import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class OptionalJwtSocketAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  // 방 생성 메시지의 티켓을 검증해 로그인 회원을 확인한다.
  async canActivate(context: ExecutionContext) {
    const client = context.switchToWs().getClient();
    const ticket = context.switchToWs().getData().ticket;

    // 비회원도 방을 만들 수 있으므로 티켓이 없는 요청은 허용한다.
    if (ticket === undefined) {
      delete client.data.user;
      return true;
    }

    const payload = await this.jwtService.verifyAsync(ticket, {
      secret: process.env.SOCKET_TICKET_SECRET,
    });

    // 방 생성 처리에서 사용할 회원 ID를 소켓에 저장한다.
    client.data.user = { id: payload.sub };

    return true;
  }
}
