import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// How many chat messages a child's family and teachers sent on one day, counted from messaging-service's
// webhook events. Shown next to the daily report. It holds counts only: the messages stay in messaging-service.
@Schema({ timestamps: true })
export class MessageActivity {
  @Prop({ required: true })
  childId: string;

  // The day in Cairo time, like the daily reports ("2026-12-18").
  @Prop({ required: true })
  day: string;

  @Prop({ required: true, trim: true })
  childName: string;

  @Prop({ required: true, trim: true })
  classroom: string;

  @Prop({ default: 0 })
  fromFamily: number;

  @Prop({ default: 0 })
  fromStaff: number;

  @Prop({ type: Date, default: null })
  lastMessageAt: Date | null;

  // The ids of the events already counted here. messaging-service sends the same id again when it
  // retries, so an event whose id is in this list is a repeat and is not counted twice.
  @Prop({ type: [String], default: [] })
  eventIds: string[];

  createdAt?: Date;
  updatedAt?: Date;
}

export type MessageActivityDocument = HydratedDocument<MessageActivity>;
export const MessageActivitySchema = SchemaFactory.createForClass(MessageActivity);

// One row per child per day. The idempotency check relies on it (see MessageActivityService.count).
MessageActivitySchema.index({ childId: 1, day: -1 }, { unique: true });
