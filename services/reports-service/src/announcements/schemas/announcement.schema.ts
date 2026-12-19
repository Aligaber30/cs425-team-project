import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const TITLE_MAX_LENGTH = 120;
export const BODY_MAX_LENGTH = 2000;

// News from the nursery to everyone (holidays, events, reminders). The admin writes them, and anyone
// may read them, without logging in, on the public Announcements page.
@Schema({ timestamps: true })
export class Announcement {
  @Prop({ required: true, trim: true, maxlength: TITLE_MAX_LENGTH })
  title: string;

  @Prop({ required: true, trim: true, maxlength: BODY_MAX_LENGTH })
  body: string;

  // A pinned announcement stays at the top of the list, above newer ones.
  @Prop({ default: false })
  pinned: boolean;

  // The admin who wrote it, from the login token.
  @Prop({ required: true })
  authorId: string;

  @Prop({ required: true, trim: true })
  authorName: string;

  // Set by MongoDB (timestamps: true). Declared here only so TypeScript knows them.
  createdAt?: Date;
  updatedAt?: Date;
}

export type AnnouncementDocument = HydratedDocument<Announcement>;
export const AnnouncementSchema = SchemaFactory.createForClass(Announcement);

// The public list: pinned first, then newest first.
AnnouncementSchema.index({ pinned: -1, createdAt: -1 });
