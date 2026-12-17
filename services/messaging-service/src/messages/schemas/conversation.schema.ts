import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// One conversation per child: the child's parent on one side, the teachers of the child's class on the other.
// It is created by the first message and keeps a short summary, so a list of conversations needs no
// second query for the last message or the unread counts.
@Schema({ timestamps: true })
export class Conversation {
  // The child's _id in children-service (Hala). The child itself is never copied here.
  @Prop({ required: true, unique: true })
  childId: string;

  // A copy of the child's name, class and parent, refreshed from children-service whenever someone writes,
  // so the list can be shown when children-service is slow. children-service stays the source of truth.
  @Prop({ required: true, trim: true })
  childName: string;

  @Prop({ required: true, trim: true, index: true })
  classroom: string;

  @Prop({ required: true, index: true })
  parentId: string;

  @Prop({ type: Date, default: null })
  lastMessageAt: Date | null;

  // The first characters of the last message, for the conversation list.
  @Prop({ default: '' })
  lastMessageText: string;

  @Prop({ default: '' })
  lastSenderName: string;

  // Messages the parent has not read yet (written by staff).
  @Prop({ default: 0, min: 0 })
  unreadForParent: number;

  // Messages the class's teachers have not read yet (written by the parent).
  @Prop({ default: 0, min: 0 })
  unreadForStaff: number;
}

export type ConversationDocument = HydratedDocument<Conversation>;
export const ConversationSchema = SchemaFactory.createForClass(Conversation);

// "My conversations, newest first" for a parent and for a class.
ConversationSchema.index({ parentId: 1, lastMessageAt: -1 });
ConversationSchema.index({ classroom: 1, lastMessageAt: -1 });
