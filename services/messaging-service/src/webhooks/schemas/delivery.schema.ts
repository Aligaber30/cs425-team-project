import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const DELIVERY_STATUSES = ['pending', 'delivered', 'failed'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

// One try at POSTing an event, for the deliveries log.
@Schema({ _id: false })
export class DeliveryAttempt {
  @Prop({ required: true })
  attempt: number;

  @Prop({ required: true })
  at: Date;

  // True when the subscriber answered 2xx.
  @Prop({ required: true })
  ok: boolean;

  // The subscriber's HTTP status, or 0 when it did not answer at all.
  @Prop({ default: 0 })
  statusCode: number;

  // Why it failed, in words ("Not reachable (ECONNREFUSED)", "Answered 500").
  @Prop({ default: '' })
  error: string;

  // The start of the subscriber's answer, to help find the problem.
  @Prop({ default: '' })
  response: string;

  // How long the try took, in milliseconds.
  @Prop({ default: 0 })
  ms: number;
}
export const DeliveryAttemptSchema = SchemaFactory.createForClass(DeliveryAttempt);

// One event on its way to one webhook. It is saved before the first try, so a waiting retry is not lost
// when messaging-service restarts: the sender picks up every delivery whose nextAttemptAt has come.
@Schema({ timestamps: true })
export class Delivery {
  @Prop({ required: true })
  webhookId: string;

  // The event's id. It stays the same on every retry, so the subscriber can tell a repeat from a new event.
  @Prop({ required: true })
  eventId: string;

  @Prop({ required: true })
  event: string;

  // Exactly what is POSTed: { id, type, createdAt, data }.
  @Prop({ type: Object, required: true })
  payload: Record<string, unknown>;

  @Prop({ type: String, enum: DELIVERY_STATUSES, default: 'pending' })
  status: DeliveryStatus;

  @Prop({ default: 0 })
  attempts: number;

  // When the next try is due; null once delivered or given up.
  @Prop({ type: Date, default: null })
  nextAttemptAt: Date | null;

  @Prop({ type: Date, default: null })
  deliveredAt: Date | null;

  @Prop({ type: [DeliveryAttemptSchema], default: [] })
  log: DeliveryAttempt[];

  createdAt?: Date;
  updatedAt?: Date;
}

export type DeliveryDocument = HydratedDocument<Delivery>;
export const DeliverySchema = SchemaFactory.createForClass(Delivery);

// "What is due now?" for the sender.
DeliverySchema.index({ status: 1, nextAttemptAt: 1 });
// "The last deliveries of this webhook" for the admin page.
DeliverySchema.index({ webhookId: 1, createdAt: -1 });
// The log keeps 30 days; MongoDB deletes older deliveries by itself.
DeliverySchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });
