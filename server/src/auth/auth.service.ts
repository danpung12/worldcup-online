import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async kakaoLogin(kakaoUser) {
    let user = await this.prisma.user.findFirst({
      where: {
        provider: 'kakao',
        provider_id: kakaoUser.provider_id,
      },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          nickname: kakaoUser.nickname,
          profile_image: kakaoUser.avatar,
          provider_id: kakaoUser.provider_id,
        },
      });
    }

    const accessToken = await this.jwtService.signAsync(
      { sub: user!.id },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m' },
    );
    const refreshToken = await this.jwtService.signAsync(
      { sub: user!.id },
      { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '30d' },
    );

    return {
      accessToken,
      refreshToken,
    };
  }

  async kakaoRefresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('리프레쉬 토큰이 필요함.');
    }
    let payload;

    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('리프레쉬 토큰이 유효하지 않음.');
    }

    return {
      accessToken: await this.jwtService.signAsync(
        { sub: payload.sub },
        { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m' },
      ),
    };
  }

  async getMe(userId: number) {
    return this.prisma.user.findUnique({
      where: { id: userId },

      select: {
        id: true,
        nickname: true,
        profile_image: true,
      },
    });
  }

  // 방 생성에만 쓸 수 있도록 로그인 토큰과 다른 키로 30초짜리 티켓을 서명한다.
  async socketTicket(userId: number) {
    const secret = process.env.SOCKET_TICKET_SECRET;
    if (!secret) {
      throw new Error('SOCKET_TICKET_SECRET이 설정되지 않았습니다.');
    }

    const ticket = await this.jwtService.signAsync(
      { sub: userId },
      { secret, expiresIn: '30s' },
    );
    return { ticket };
  }
}
