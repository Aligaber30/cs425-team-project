import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Delivery, DeliverySchema } from './schemas/delivery.schema.js';
import { Webhook, WebhookSchema } from './schemas/webhook.schema.js';
import { WebhookSender } from './webhook-sender.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksService } from './webhooks.service.js';

// messaging-service as a webhook provider: subscribers, signed POSTs, retries and a deliveries log.
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Webhook.name, schema: WebhookSchema },
      { name: Delivery.name, schema: DeliverySchema },
    ]),
  ],
  controllers: [WebhooksController],
  providers: [WebhooksService, WebhookSender],
  exports: [WebhooksService],
})
export class WebhooksModule {}
