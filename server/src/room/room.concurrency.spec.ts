import { PrismaService } from 'prisma/prisma.service';
import { RoomService } from './room.service';
import { RedisService } from 'src/redis/redis.service';

describe('투표 동시성 테스트', () => {
  let prisma: PrismaService;
  let service: RoomService;
  let matchId: number;
  let itemAId: number;
  let userId: number | undefined;
  let roomCode: string;
  let roomId: number;
  let itemCId: number;

  beforeAll(async () => {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('DATABASE_URL이 설정되지 않았습니다.');
    }

    const url = new URL(databaseUrl);

    if (
      url.hostname !== 'localhost' ||
      url.port !== '5433' ||
      url.pathname !== '/worldcup_test'
    ) {
      throw new Error('테스트용 DB가 아닙니다.');
    }

    prisma = new PrismaService();
    await prisma.$connect();

    service = new RoomService(prisma, {} as RedisService);
  });

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: {
        provider_id: 'test-user-1',
        nickname: '테스트유저',
      },
    });

    userId = user.id;

    const game = await prisma.worldcupGame.create({
      data: {
        title: '동시성 테스트 ',
        creator_id: user.id,
      },
    });

    const itemA = await prisma.worldcupItem.create({
      data: {
        name: 'A후보',
        image_url: 'https://example.com/a.jpg',
        game_id: game.id,
      },
    });

    const itemB = await prisma.worldcupItem.create({
      data: {
        name: 'B후보',
        image_url: 'https://example.com/b.jpg',
        game_id: game.id,
      },
    });

    const itemC = await prisma.worldcupItem.create({
      data: {
        name: 'C후보',
        image_url: 'https://example.com/c.jpg',
        game_id: game.id,
      },
    });

    itemCId = itemC.id;

    const itemD = await prisma.worldcupItem.create({
      data: {
        name: 'D후보',
        image_url: 'https://example.com/d.jpg',
        game_id: game.id,
      },
    });

    itemAId = itemA.id;

    const room = await prisma.worldcupRoom.create({
      data: {
        game_id: game.id,
        room_code: `test-${game.id}`,
      },
    });

    roomId = room.id;
    roomCode = room.room_code;

    const member1 = await prisma.roomMember.create({
      data: {
        nickname: '참가자1',
        room_id: room.id,
        is_host: true,
      },
    });
    const member2 = await prisma.roomMember.create({
      data: {
        nickname: '참가자2',
        room_id: room.id,
        is_host: false,
      },
    });
    const member3 = await prisma.roomMember.create({
      data: {
        nickname: '참가자3',
        room_id: room.id,
        is_host: false,
      },
    });

    const match = await prisma.worldcupMatch.create({
      data: {
        item_a_id: itemA.id,
        item_b_id: itemB.id,
        room_id: room.id,
        round_id: 1,
        match_index: 1,
        winner_id: null,
      },
    });

    matchId = match.id;

    const match2 = await prisma.worldcupMatch.create({
      data: {
        item_a_id: itemC.id,
        item_b_id: itemD.id,
        room_id: room.id,
        round_id: 1,
        match_index: 2,
        winner_id: itemC.id,
      },
    });

    const vote1 = await prisma.worldcupVote.create({
      data: {
        member_id: member1.id,
        match_id: match.id,
        select_item_id: itemA.id,
        room_id: room.id,
      },
    });

    const vote2 = await prisma.worldcupVote.create({
      data: {
        member_id: member2.id,
        match_id: match.id,
        select_item_id: itemA.id,
        room_id: room.id,
      },
    });

    const vote3 = await prisma.worldcupVote.create({
      data: {
        member_id: member3.id,
        match_id: match.id,
        select_item_id: itemB.id,
        room_id: room.id,
      },
    });
  });

  it('동시에 10개의 요청이 들어와도 한 명의 승자만 확정되는지 테스트', async () => {
    //Given
    const updateSpy = jest.spyOn(prisma.worldcupMatch, 'updateMany');

    //When
    const result = await Promise.allSettled(
      Array.from({ length: 10 }, () => service.decideMatchWinner(matchId)),
    );

    const updateResults = await Promise.all(
      updateSpy.mock.results.map((result) => result.value),
    );

    expect(updateResults.filter((item) => item.count === 1)).toHaveLength(1);
    expect(updateResults.filter((item) => item.count === 0)).toHaveLength(9);
  });

  it('다음 매치가 하나만 생성되는지 검증', async () => {
    await service.decideMatchWinner(matchId);

    const match = await prisma.worldcupMatch.findUniqueOrThrow({
      where: { id: matchId },
    });

    const result2 = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        service.createNextRound(roomCode, match),
      ),
    );

    const nextMatch = await prisma.worldcupMatch.findMany({
      where: {
        room_id: roomId,
        round_id: 2,
      },
    });

    expect(nextMatch).toHaveLength(1);
    expect(
      result2.filter((result) => result.status === 'rejected'),
    ).toHaveLength(0);
  });

  afterEach(async () => {
    if (userId === undefined) return;

    await prisma.user.delete({
      where: {
        id: userId,
      },
    });
    userId = undefined;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });
});
