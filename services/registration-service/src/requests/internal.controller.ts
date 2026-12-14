import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { RequestsService } from './requests.service';

// For other services only (never the browser): they send the shared secret in "x-internal-key".
@ApiTags('internal (other services only)')
@ApiHeader({ name: 'x-internal-key', required: true })
@Controller('internal/registrations')
@UseGuards(InternalKeyGuard)
@SkipThrottle()
export class InternalRegistrationsController {
  constructor(private readonly requests: RequestsService) {}

  // auth-service asks this when someone logs in but has no account yet.
  @Get('status')
  async status(@Query('email') email = '') {
    return { status: await this.requests.statusFor(email) };
  }
}
