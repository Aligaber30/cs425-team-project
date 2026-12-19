import {
  Controller,
  Get,
  Headers,
  HttpCode,
  MessageEvent,
  Param,
  Patch,
  Post,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Observable, from, switchMap } from 'rxjs';
import { AuthHeader } from '../common/auth-header.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard, type AuthUser } from '../common/jwt-auth.guard';
import { JwtQueryAuthGuard } from '../common/jwt-query-auth.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { ListNotificationsQuery } from './dto/list-notifications.query';
import { LiveFeedService } from './live-feed.service';
import { NotificationsService } from './notifications.service';

// The admins' notification centre. Everything here is for admins only.
@ApiTags('notifications (admins)')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly feed: LiveFeedService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  async list(
    @Query() query: ListNotificationsQuery,
    @CurrentUser() admin: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.notifications.list(admin.sub, query, authorization);
  }

  @Get('unread-count')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  async unreadCount(@CurrentUser() admin: AuthUser) {
    return { unread: await this.notifications.unreadCount(admin.sub) };
  }

  // Live alert: the admin page opens this with EventSource and gets an event for every new notification.
  // GET /notifications/stream?token=<jwt>
  // After a dropped connection the browser reconnects by itself and sends "Last-Event-ID"; we replay what was missed.
  @Sse('stream')
  @SkipThrottle() // one long-lived connection, not a flood
  @UseGuards(JwtQueryAuthGuard, RolesGuard)
  @Roles('admin')
  stream(
    @Headers('last-event-id') lastEventId?: string,
  ): Observable<MessageEvent> {
    return from(this.notifications.missedSince(lastEventId)).pipe(
      switchMap((missed) => this.feed.stream(missed)),
    );
  }

  @Post('read-all')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  readAll(@CurrentUser() admin: AuthUser) {
    return this.notifications.markAllRead(admin.sub);
  }

  @Patch(':id/read')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  markRead(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.notifications.markRead(id, admin.sub);
  }
}
