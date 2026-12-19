import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { InternalKeyGuard } from '../common/internal-key.guard';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { NotificationsService } from './notifications.service';

// For other services only (never the browser): they send the shared secret in "x-internal-key".
@ApiTags('internal (other services only)')
@ApiHeader({ name: 'x-internal-key', required: true })
@Controller('internal/notifications')
@UseGuards(InternalKeyGuard)
@SkipThrottle()
export class InternalNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  // registration-service reports a new, reviewed or resubmitted sign-up request here.
  @Post()
  @HttpCode(201)
  create(@Body() dto: CreateNotificationDto) {
    return this.notifications.create(dto);
  }
}
