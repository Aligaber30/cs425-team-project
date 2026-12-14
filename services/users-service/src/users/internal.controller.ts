import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { InternalCreateUserDto } from './dto/internal-create-user.dto';
import { VerifyCredentialsDto } from './dto/verify-credentials.dto';
import { UsersService } from './users.service';

// Routes for other services only (auth-service). They need the shared "x-internal-key".
@ApiTags('internal (service to service)')
@ApiSecurity('internal-key')
@SkipThrottle() // auth-service calls these from one address, all day
@Controller('internal/users')
@UseGuards(InternalKeyGuard)
export class InternalUsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  create(@Body() dto: InternalCreateUserDto) {
    return this.users.createFromHash(dto);
  }

  @Post('verify')
  @HttpCode(200)
  async verify(@Body() dto: VerifyCredentialsDto) {
    return { user: await this.users.verify(dto.email, dto.password) };
  }

  @Get('exists')
  async exists(@Query('email') email = '') {
    return { exists: await this.users.exists(email) };
  }
}
