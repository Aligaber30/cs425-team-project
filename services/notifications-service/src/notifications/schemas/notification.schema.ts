import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NotificationDocument = HydratedDocument<AdminNotification>;

// What happened to a sign-up request.
export const NOTIFICATION_KINDS = [
  'request.created',
  'request.updated',
  'request.resubmitted',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

// One entry in the admins' notification centre. It is saved, so an admin who was offline still sees it later.
@Schema({
  timestamps: true,
  collection: 'notifications',
  toJSON: {
    transform: (_doc, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
})
export class AdminNotification {
  @Prop({ type: String, enum: NOTIFICATION_KINDS, required: true })
  kind: NotificationKind;

  // A short line for the list, for example "New parent sign-up: Mona".
  @Prop({ required: true, trim: true })
  title: string;

  // The sign-up request this is about (a copy, without the password hash).
  @Prop({ type: Object, default: {} })
  request: Record<string, unknown>;

  // The id of the account that was created when a request is approved (used to look up the parent's children).
  @Prop({ type: String, default: null })
  userId: string | null;

  // Ids of the admins who have read it. Every admin has their own read state.
  @Prop({ type: [String], default: [] })
  readBy: string[];
}

export const AdminNotificationSchema =
  SchemaFactory.createForClass(AdminNotification);
AdminNotificationSchema.index({ createdAt: -1 });
