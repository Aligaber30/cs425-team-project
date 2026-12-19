import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WebhookEventDto } from './dto/webhook-event.dto.js';
import { MessageActivityService } from './message-activity.service.js';
import { WebhookSignatureGuard } from './webhook-signature.guard.js';

// reports-service as a webhook subscriber. messaging-service POSTs here when a chat message is sent.
// No login token: a service calls this, not a person. WebhookSignatureGuard checks the HMAC signature
// instead (401 when it is wrong or too old). Any 2xx answer tells messaging-service to stop retrying.
@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly activity: MessageActivityService) {}

  @Post('messaging')
  @HttpCode(200)
  @UseGuards(WebhookSignatureGuard)
  @ApiOperation({ summary: 'For messaging-service only. Receives signed chat events and counts the messages of each day' })
  @ApiHeader({ name: 'X-Webhook-Signature', description: 'sha256=<HMAC-SHA256 of "<timestamp>.<raw body>" with the shared secret, hex>' })
  @ApiHeader({ name: 'X-Webhook-Timestamp', description: 'Unix time in seconds. Refused when more than 5 minutes off' })
  @ApiHeader({ name: 'X-Webhook-Id', required: false, description: 'The event id (the same as id in the body)' })
  receive(@Body() event: WebhookEventDto) {
    return this.activity.handle(event);
  }
}
