import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, type AuthedRequest } from '../common/jwt-auth.guard';
import { RegisterDto } from '../requests/dto/register.dto';
import { RequestsService } from '../requests/requests.service';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly requests: RequestsService,
  ) {}

  // Public sign-up: creates a request that an admin must approve.
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    const request = await this.requests.register(dto);
    return {
      message: 'Request sent. An administrator will review it shortly.',
      pending: true,
      request,
    };
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  // Who am I? Reads the login token.
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthedRequest) {
    const { sub, role, name } = req.user!;
    return { id: sub, role, name };
  }
}
