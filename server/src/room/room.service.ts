import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { v4 } from 'uuid';
import { RedisService } from 'src/redis/redis.service';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class RoomService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisService: RedisService,
  ) {}

  private getStateKey(roomCode: string) {
    return `${roomCode}:state`;
  }

  async createRoom(dto: CreateRoomDto, userId?: number) {
    if (userId) {
      const loginUser = await this.prisma.user.findUnique({
        where: {
          id: userId,
        },
      });

      if (!loginUser) {
        throw new UnauthorizedException('사용자 정보를 찾을 수 없습니다.');
      }
      const room = await this.prisma.worldcupRoom.create({
        data: {
          game_id: dto.gameId,
          room_code: v4().slice(0, 5),
          member: {
            create: {
              nickname: loginUser.nickname,
              is_host: true,
              user_id: userId,
              avatar: loginUser.profile_image,
            },
          },
        },
        include: {
          member: true,
        },
      });

      await this.redisService.redis.set(
        this.getStateKey(room.room_code),
        'WAITING',
        'EX',
        60 * 60 * 24,
      );

      return room;
    }

    const room = await this.prisma.worldcupRoom.create({
      data: {
        game_id: dto.gameId,
        room_code: v4().slice(0, 5),
        member: {
          create: {
            nickname: dto.nickname,
            is_host: true,
            avatar: dto.avatar,
          },
        },
      },
      include: {
        member: true,
      },
    });

    await this.redisService.redis.set(
      this.getStateKey(room.room_code),
      'WAITING',
      'EX',
      60 * 60 * 24,
    );

    return room;
  }

  async getRoomByCode(roomCode: string) {
    const room = await this.prisma.worldcupRoom.findUnique({
      where: {
        room_code: roomCode,
      },
      include: {
        member: true,
        game: {
          include: {
            items: true,
          },
        },
      },
    });

    if (!room) throw new NotFoundException('방을 찾을 수 없습니다.');

    return room;
  }

  async startGame(roomCode: string, memberId: number, roundSize?: number) {
    const host = await this.checkHost(roomCode, memberId);

    if (!host)
      throw new ForbiddenException('방장만 게임을 시작할 수 있습니다.');

    const room = await this.getRoomByCode(roomCode);

    const alreadyStart = await this.prisma.worldcupMatch.findFirst({
      where: { room_id: room.id },
    });

    // 이미 시작한 게임이 있을 경우 다시 시작하지 않도록 예외처리
    if (alreadyStart) {
      throw new BadRequestException('이미 시작된 게임입니다.');
    }

    const items = room.game.items.map((item) => item.id);

    // 라운드 수 보다 선택한 강이 많을 경우 예외처리
    if (roundSize && roundSize > items.length) {
      throw new BadRequestException(
        `${items.length}개보다 많이 선택할 수 없습니다.`,
      );
    }

    // 8, 16, 32, 64, 128강만 가능하도록 예외처리.
    const ValidRounds = [8, 16, 32, 64, 128];

    if (roundSize && !ValidRounds.includes(roundSize)) {
      throw new BadRequestException('지원하지 않는 라운드입니다.');
    }

    const randomItems = [...items].sort(() => Math.random() - 0.5);

    const sizeItems = roundSize ? randomItems.slice(0, roundSize) : randomItems;

    await this.createMatches(room.id, 1, sizeItems);

    await this.redisService.redis.set(
      this.getStateKey(roomCode),
      'PLAYING',
      'EX',
      60 * 60 * 24,
    );

    return this.getCurrentMatch(roomCode);
  }

  async createMatches(roomId, roundId: number, items: number[]) {
    let index = 1;

    for (let i = 0; i < items.length; i += 2) {
      await this.prisma.worldcupMatch.createMany({
        data: {
          room_id: roomId,
          round_id: roundId,
          match_index: index,

          item_a_id: items[i],
          item_b_id: items[i + 1],
        },
        skipDuplicates: true,
      });
      index++;
    }
  }

  async getCurrentMatch(roomCode: string) {
    const room = await this.getRoomByCode(roomCode);

    const match = await this.prisma.worldcupMatch.findFirst({
      where: {
        room_id: room.id,
        winner_id: null,
      },
      orderBy: [{ round_id: 'asc' }, { match_index: 'asc' }],
      include: {
        item_a: true,
        item_b: true,
      },
    });

    if (!match) {
      throw new NotFoundException('진행 중인 매치가 없습니다.');
    }

    return match;
  }

  async getRoundMatches(roomId: number, roundId: number) {
    return this.prisma.worldcupMatch.findMany({
      where: {
        room_id: roomId,
        round_id: roundId,
      },
      orderBy: {
        match_index: 'asc',
      },
    });
  }

  private getTieKey(matchId: number) {
    return `match:${matchId}:vote-member`;
  }

  private async setTie(matchId: number, memberId: number) {
    await this.redisService.redis.set(
      this.getTieKey(matchId),
      String(memberId),
      'EX',
      60 * 60,
    );
  }

  private async getTie(matchId: number) {
    const memberId = await this.redisService.redis.get(this.getTieKey(matchId));

    if (memberId === null) {
      return null;
    }

    return Number(memberId);
  }

  private async clearTie(matchId: number) {
    await this.redisService.redis.del(this.getTieKey(matchId));
  }

  // 현재 매치에 투표 저장
  // 전원 투표 완료 시 승자 결정
  // 동점이면 투표 초기화 후 재투표
  // 승자 결정 후 다음 매치 또는 다음 라운드 반환
  async vote(roomCode: string, selectItemId: number, memberId: number) {
    const match = await this.getCurrentMatch(roomCode);

    const tieMembers = await this.getTie(match.id);

    if (tieMembers) {
      if (tieMembers !== memberId) {
        throw new ForbiddenException('이번 투표자가 아닙니다.');
      }
      await this.prisma.worldcupMatch.update({
        where: {
          id: match.id,
        },
        data: {
          winner_id: selectItemId,
        },
      });

      await this.clearTie(match.id);
      return this.returnNextMatch(roomCode, match, { memberId, selectItemId });
    }

    if (selectItemId !== match.item_a_id && selectItemId !== match.item_b_id) {
      throw new BadRequestException('현재 매치의 후보에만 투표할 수 있습니다.');
    }

    const preVote = await this.prisma.worldcupVote.findUnique({
      where: {
        member_id_match_id: {
          member_id: memberId,
          match_id: match.id,
        },
      },
    });

    if (preVote?.select_item_id == selectItemId) {
      return {
        status: 'voting' as const,
        vote: { memberId, selectItemId },
      };
    }

    try {
      await this.prisma.worldcupVote.upsert({
        where: {
          member_id_match_id: {
            member_id: memberId,
            match_id: match.id,
          },
        },

        update: {
          select_item_id: selectItemId,
        },

        create: {
          room_id: match.room_id,
          match_id: match.id,
          member_id: memberId,
          select_item_id: selectItemId,
        },
      });
    } catch (e) {
      throw new BadRequestException('투표 처리에 실패했습니다.');
    }

    const memberCount = await this.prisma.roomMember.count({
      where: {
        room_id: match.room_id,
      },
    });

    const voteCount = await this.prisma.worldcupVote.count({
      where: {
        match_id: match.id,
      },
    });

    if (voteCount < memberCount) {
      return {
        status: 'voting' as const,
        vote: { memberId, selectItemId },
      };
    } else {
      if (match.winner_id) {
        return {
          status: 'winner' as const,
          winnerId: match.winner_id,
        };
      }
      const result = await this.decideMatchWinner(match.id);

      if (result.status === 'tie') {
        await this.prisma.worldcupVote.deleteMany({
          where: {
            match_id: match.id,
          },
        });
        const tieMembers = await this.pickRandomMember(match.room_id);
        await this.setTie(match.id, tieMembers);

        return {
          match,
          status: 'tie' as const,
          tieMembers,
        };
      }
    }

    return this.returnNextMatch(roomCode, match, { memberId, selectItemId });
  }

  private async returnNextMatch(
    roomCode: string,
    match,
    vote: { memberId; selectItemId },
  ) {
    const allMatch = await this.getRoundMatches(match.room_id, match.round_id);
    if (allMatch.every((match) => match.winner_id !== null)) {
      return this.createNextRound(roomCode, match);
    }

    return {
      status: 'nextMatch' as const,
      match: await this.getCurrentMatch(roomCode),
      vote,
    };
  }

  async decideMatchWinner(matchId: number) {
    const match = await this.prisma.worldcupMatch.findUnique({
      where: {
        id: matchId,
      },
    });

    if (!match) throw new NotFoundException('매치를 찾을 수 없습니다. ');

    const AVoteCount = await this.prisma.worldcupVote.count({
      where: {
        match_id: matchId,
        select_item_id: match.item_a_id,
      },
    });

    const BVoteCount = await this.prisma.worldcupVote.count({
      where: {
        match_id: matchId,
        select_item_id: match.item_b_id,
      },
    });

    if (AVoteCount === BVoteCount) {
      return { status: 'tie' as const };
    }

    const winnerId =
      AVoteCount > BVoteCount ? match.item_a_id : match.item_b_id;

    const result = await this.prisma.worldcupMatch.updateMany({
      where: {
        id: match.id,
        winner_id: null,
      },
      data: {
        winner_id: winnerId,
      },
    });

    if (result.count === 0) {
      const decideMatch = await this.prisma.worldcupMatch.findUnique({
        where: {
          id: match.id,
        },
      });

      return {
        status: 'winner' as const,
        winnerId: decideMatch!.winner_id,
      };
    }

    return {
      status: 'winner' as const,
      winnerId,
    };
  }

  async createNextRound(roomCode, match) {
    const matches = await this.getRoundMatches(match.room_id, match.round_id);

    const winnerIds = matches.map((match) => match.winner_id!);

    if (winnerIds.length === 1) {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.worldcupRoom.updateMany({
          where: {
            id: match.room_id,
            winner_counted: false,
          },
          data: {
            winner_counted: true,
          },
        });

        if (result.count === 1) {
          const gameId = await tx.worldcupRoom.findUniqueOrThrow({
            where: { id: match.room_id },
            select: { game_id: true },
          });
          await tx.worldcupItem.update({
            where: {
              id: winnerIds[0],
            },
            data: {
              wincount: {
                increment: 1,
              },
            },
          });

          await tx.worldcupGame.update({
            where: { id: gameId.game_id },
            data: {
              play_count: {
                increment: 1,
              },
            },
          });
        }
      });
      await this.redisService.redis.set(
        this.getStateKey(roomCode),
        'FINISHED',
        'EX',
        60 * 60 * 24,
      );

      return {
        winnerId: winnerIds[0],
        finished: true,
      };
    }

    const nextRoundId = match.round_id + 1;
    const IsnextRound = await this.prisma.worldcupMatch.findFirst({
      where: {
        room_id: match.room_id,
        round_id: nextRoundId,
      },
    });
    if (IsnextRound) {
      return this.getCurrentMatch(roomCode);
    }

    await this.createMatches(match.room_id, nextRoundId, winnerIds);

    return this.getCurrentMatch(roomCode);
  }

  async checkHost(roomCode: string, memberId: number) {
    const member = await this.prisma.roomMember.findFirst({
      where: {
        id: memberId,
        is_host: true,
        room: {
          room_code: roomCode,
        },
      },
    });

    // true, false로 리턴.
    return !!member;
  }

  async joinRoom(roomCode: string, nickname: string, avatar: string) {
    const room = await this.getRoomByCode(roomCode);

    const member = await this.prisma.roomMember.create({
      data: {
        room_id: room.id,
        nickname,
        is_host: false,
        avatar,
      },
    });

    const updateRoom = await this.getRoomByCode(roomCode);

    return { room: updateRoom, member };
  }

  private async pickRandomMember(roomId: number) {
    const members = await this.prisma.roomMember.findMany({
      where: {
        room_id: roomId,
      },
      select: {
        id: true,
        tie_count: true,
      },
    });

    if (!members) {
      throw new BadRequestException('참여자가 없습니다.');
    }
    const minTieCount = Math.min(...members.map((member) => member.tie_count));

    const minMember = members.filter(
      (member) => member.tie_count === minTieCount,
    );

    const randomCount = Math.floor(Math.random() * minMember.length);
    const randomMember = minMember[randomCount];

    await this.prisma.roomMember.update({
      where: {
        id: randomMember.id,
      },
      data: {
        tie_count: {
          increment: 1,
        },
      },
    });

    return randomMember.id;
  }

  async state(memberId: number, roomCode: string) {
    const member = await this.prisma.roomMember.findFirst({
      where: {
        id: memberId,
        room: {
          room_code: roomCode,
        },
      },
      include: {
        room: {
          include: {
            member: true,
            game: true,
          },
        },
      },
    });

    if (!member) {
      throw new NotFoundException('방 참여자를 찾을 수 없습니다.');
    }

    let match: any = null;
    let vote: any = null;

    const status =
      (await this.redisService.redis.get(this.getStateKey(roomCode))) ??
      'WAITING';

    let tieVoteMemberId: any = null;

    if (status === 'PLAYING') {
      match = await this.getCurrentMatch(roomCode);

      tieVoteMemberId = await this.getTie(match.id);

      vote = await this.prisma.worldcupVote.findUnique({
        where: {
          member_id_match_id: {
            member_id: memberId,
            match_id: match.id,
          },
        },
      });
    }

    return {
      room: member.room,
      member,
      match,
      vote,
      status,
      tieVoteMemberId,
    };
  }

  // 하루 된 게임방 정리 코드.
  @Cron('0 0 * * * *')
  async roomClean() {
    const cleantime = new Date(Date.now() - 24 * 60 * 60 * 1000);

    await this.prisma.worldcupRoom.deleteMany({
      where: { created_at: { lt: cleantime } },
    });
  }
}
