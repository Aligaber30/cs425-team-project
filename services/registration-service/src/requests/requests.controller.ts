import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Sse,
  MessageEvent,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Observable } from 'rxjs';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard, type AuthUser } from '../common/jwt-auth.guard';
import { JwtQueryAuthGuard } from '../common/jwt-query-auth.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { AlertsService } from './alerts.service';
import { ApproveRequestDto } from './dto/approve-request.dto';
import { RegisterDto } from './dto/register.dto';
import { RequestsService } from './requests.service';
import type { RequestStatus } from './schemas/registration-request.schema';

const STATUSES: RequestStatus[] = ['pending', 'approved', 'rejected'];

// Sign-up requests: anyone can ask for an account, admins review the requests.
@ApiTags('registrations (sign-up requests)')
@Controller('registrations')
export class RequestsController {
  constructor(
    private readonly requests: RequestsService,
    private readonly alerts: AlertsService,
  ) {}

  // Public sign-up: creates a request that an admin must approve.
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } }) // 10 sign-up requests a minute per address
  async register(@Body() dto: RegisterDto) {
    const request = await this.requests.register(dto);
    return {
      message: 'Request sent. An administrator will review it shortly.',
      pending: true,
      request,
    };
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  list(@Query('status') status?: string) {
    if (status !== undefined && !STATUSES.includes(status as RequestStatus)) {
      throw new BadRequestException(`status must be one of: ${STATUSES.join(', ')}`);
    }
    return this.requests.list(status as RequestStatus | undefined);
  }

  // Live alert: the admin page opens this with EventSource and gets an event for every new request.
  // GET /registrations/stream?token=<jwt>
  @Sse('stream')
  @ApiBearerAuth()
  @SkipThrottle() // one long-lived connection, not a flood
  @UseGuards(JwtQueryAuthGuard, RolesGuard)
  @Roles('admin')
  stream(): Observable<MessageEvent> {
    return this.alerts.stream();
  }

  @Patch(':id/approve')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  approve(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ApproveRequestDto, @CurrentUser('sub') adminId: string) {
    return this.requests.approve(id, dto, adminId);
  }

  @Patch(':id/reject')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  reject(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser('sub') adminId: string) {
    return this.requests.reject(id, adminId);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @HttpCode(204)
  async remove(@Param('id', ParseObjectIdPipe) id: string) {
    await this.requests.remove(id);
  }
}
