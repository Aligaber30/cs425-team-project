import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ChildrenClientModule } from '../children-client/children-client.module';
import { InternalNotificationsController } from './internal.controller';
import { LiveFeedService } from './live-feed.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import {
  AdminNotification,
  AdminNotificationSchema,
} from './schemas/notification.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AdminNotification.name, schema: AdminNotificationSchema },
    ]),
    ChildrenClientModule,
  ],
  controllers: [NotificationsController, InternalNotificationsController],
  providers: [NotificationsService, LiveFeedService],
})
export class NotificationsModule {}
