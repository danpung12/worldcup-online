import {
  Controller,
  Get,
  Post,
  UseGuards,
  Req,
  Res,
  Header,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';
import { GetUser } from './decorator/user.decorator';
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private getCookieOptions() {
    const isProduction = process.env.NODE_ENV === 'production';

    return {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
    } as const;
  }

  @Get('kakao')
  @UseGuards(AuthGuard('kakao'))
  kakaoLogin() {}

  @Get('kakao/callback')
  @UseGuards(AuthGuard('kakao'))
  async callback(@Req() req, @Res() res) {
    const { accessToken, refreshToken } = await this.authService.kakaoLogin(
      req.user,
    );
    res.cookie('accessToken', accessToken, this.getCookieOptions());
    res.cookie('refreshToken', refreshToken, this.getCookieOptions());

    return res.redirect(`${process.env.FRONTEND_URL}?login=success`);
  }

  @Post('refresh')
  async refresh(@Req() req, @Res({ passthrough: true }) res) {
    const { accessToken } = await this.authService.kakaoRefresh(
      req.cookies.refreshToken,
    );

    res.cookie('accessToken', accessToken, this.getCookieOptions());
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res) {
    res.clearCookie('accessToken', this.getCookieOptions());
    res.clearCookie('refreshToken', this.getCookieOptions());
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  me(@GetUser('id') userId: number) {
    return this.authService.getMe(userId);
  }

  // 로그인 쿠키로 확인한 회원에게 방 생성용 티켓을 발급한다.
  @Post('socket-ticket')
  @UseGuards(AuthGuard('jwt'))
  @Header('Cache-Control', 'no-store')
  socketTicket(@GetUser('id') userId: number) {
    return this.authService.socketTicket(userId);
  }
}
