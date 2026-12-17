import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const MESSAGE_MAX_LENGTH = 1000;
export const SENDER_ROLES = ['parent', 'teacher'] as const;
export type SenderRole = (typeof SENDER_ROLES)[number];

// One chat message in a child's conversation.
@Schema({ timestamps: true })
export class Message {
  // Which conversation: the child's _id in children-service.
  @Prop({ required: true })
  childId: string;

  // Who wrote it, from the login token.
  @Prop({ required: true })
  senderId: string;

  @Prop({ required: true, trim: true })
  senderName: string;

  @Prop({ type: String, required: true, enum: SENDER_ROLES })
  senderRole: SenderRole;

  @Prop({ required: true, trim: true, maxlength: MESSAGE_MAX_LENGTH })
  text: string;

  // Set by MongoDB (timestamps: true). Declared here only so TypeScript knows them.
  createdAt?: Date;
  updatedAt?: Date;
}

export type MessageDocument = HydratedDocument<Message>;
export const MessageSchema = SchemaFactory.createForClass(Message);

// Every read is "the newest messages of this child", and older pages go back by createdAt.
MessageSchema.index({ childId: 1, createdAt: -1 });
