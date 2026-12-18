import { OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';
import { WEBHOOK_EVENTS, type WebhookEvent } from '../schemas/webhook.schema.js';

// Body of POST /messages/webhooks.
export class CreateWebhookDto {
  /** Where to POST the events, for example http://localhost:4008/webhooks/messaging */
  @Trim()
  @IsUrl(
    { require_protocol: true, protocols: ['http', 'https'], require_tld: false },
    { message: 'url must be a full web address starting with http:// or https://' },
  )
  @MaxLength(500)
  url: string;

  /** Which events to send. Default: all of them. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'Choose at least one event' })
  @ArrayUnique()
  @IsIn(WEBHOOK_EVENTS, { each: true, message: `events can only be: ${WEBHOOK_EVENTS.join(', ')}` })
  events?: WebhookEvent[];

  /** The shared secret, at least 16 characters. Leave it out and a strong one is made for you. */
  @IsOptional()
  @IsString()
  @MinLength(16, { message: 'The secret must be at least 16 characters' })
  @MaxLength(200)
  secret?: string;

  /** A note for the admins, for example "reports-service: message activity". */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  description?: string;
}

// Body of PATCH /messages/webhooks/:id. The secret cannot be changed: delete the webhook and add it again.
export class UpdateWebhookDto extends PartialType(OmitType(CreateWebhookDto, ['secret'] as const)) {
  /** false stops sending events, and stops the retries that are waiting. */
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

// Query of GET /messages/webhooks/:id/deliveries.
export class ListDeliveriesQuery {
  /** How many, newest first: 1 to 100 (default 20). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
