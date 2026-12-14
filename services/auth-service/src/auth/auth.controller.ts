import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard, type AuthUser } from '../common/jwt-auth.guard';
import { RegisterDto } from '../requests/dto/register.dto';
import { RequestsService } from '../requests/requests.service';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly requests: RequestsService,
  ) {}

  // Public sign-up: creates a request that an admin must approve.
  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } }) // 10 sign-up requests a minute per address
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
  @Throttle({ default: { limit: 10, ttl: 60_000 } }) // slows down password guessing
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  // Who am I? Reads the login token.
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  me(@CurrentUser() user: AuthUser) {
    const { sub, role, name } = user;
    return { id: sub, role, name };
  }
}
