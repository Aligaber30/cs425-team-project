import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MessageActivity, MessageActivitySchema } from './message-activity.schema.js';
import { MessageActivityService } from './message-activity.service.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';
import { WebhooksController } from './webhooks.controller.js';

// Message activity from messaging-service's webhooks, shown next to the daily reports.
@Module({
  imports: [MongooseModule.forFeature([{ name: MessageActivity.name, schema: MessageActivitySchema }])],
  controllers: [WebhooksController],
  providers: [MessageActivityService, WebhookSignatureGuard],
  exports: [MessageActivityService],
})
export class ActivityModule {}
