import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// What a subscriber can ask to be told about.
//   message.created    a parent or a teacher sent a chat message
//   conversation.read  a parent or the class teachers read a conversation
// ("ping" is only sent by the admin's "Send a test" button, to every webhook.)
export const WEBHOOK_EVENTS = ['message.created', 'conversation.read'] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

// A subscriber: another service (or any HTTP address) that wants a signed POST when an event happens.
// reports-service is one: it counts the messages of each child's day for the daily report.
@Schema({ timestamps: true })
export class Webhook {
  // Where the events are POSTed.
  @Prop({ required: true, trim: true })
  url: string;

  @Prop({ type: [String], enum: WEBHOOK_EVENTS, required: true })
  events: WebhookEvent[];

  // Shared with the subscriber only. Each POST is signed with it (HMAC-SHA256), so the subscriber can
  // check that the event really comes from messaging-service and was not changed on the way.
  // Never sent back by the API after the webhook is created.
  @Prop({ required: true })
  secret: string;

  // Switched off: no new events are sent, and waiting retries stop.
  @Prop({ default: true })
  active: boolean;

  @Prop({ default: '', trim: true, maxlength: 200 })
  description: string;

  // The admin who added it, from the login token.
  @Prop({ required: true })
  createdBy: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export type WebhookDocument = HydratedDocument<Webhook>;
export const WebhookSchema = SchemaFactory.createForClass(Webhook);
WebhookSchema.index({ active: 1, events: 1 });
