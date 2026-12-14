import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Query,
  Sse,
  MessageEvent,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Observable } from 'rxjs';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard, type AuthUser } from '../common/jwt-auth.guard';
import { JwtQueryAuthGuard } from '../common/jwt-query-auth.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { AlertsService } from './alerts.service';
import { ApproveRequestDto } from './dto/approve-request.dto';
import { RequestsService } from './requests.service';
import type { RequestStatus } from './schemas/registration-request.schema';

const STATUSES: RequestStatus[] = ['pending', 'approved', 'rejected'];

// Admin screen for sign-up requests.
@ApiTags('sign-up requests (admin)')
@ApiBearerAuth()
@Controller('auth/requests')
export class RequestsController {
  constructor(
    private readonly requests: RequestsService,
    private readonly alerts: AlertsService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  list(@Query('status') status?: string) {
    if (status !== undefined && !STATUSES.includes(status as RequestStatus)) {
      throw new BadRequestException(`status must be one of: ${STATUSES.join(', ')}`);
    }
    return this.requests.list(status as RequestStatus | undefined);
  }

  // Live alert: the admin page opens this with EventSource and gets an event for every new request.
  // GET /auth/requests/stream?token=<jwt>
  @Sse('stream')
  @SkipThrottle() // one long-lived connection, not a flood
  @UseGuards(JwtQueryAuthGuard, RolesGuard)
  @Roles('admin')
  stream(): Observable<MessageEvent> {
    return this.alerts.stream();
  }

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  approve(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ApproveRequestDto, @CurrentUser('sub') adminId: string) {
    return this.requests.approve(id, dto, adminId);
  }

  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  reject(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser('sub') adminId: string) {
    return this.requests.reject(id, adminId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @HttpCode(204)
  async remove(@Param('id', ParseObjectIdPipe) id: string) {
    await this.requests.remove(id);
  }
}
