import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type LessonDocument = HydratedDocument<Lesson>;

@Schema({ timestamps: true })
export class Lesson {
  @Prop({ required: true, trim: true })
  classroom: string;

  // A calendar day as text, "2026-12-16". Not a Date, so no time zone can move it to another day.
  @Prop({ required: true, index: true })
  day: string;

  @Prop({ required: true, trim: true })
  subject: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ default: '' })
  description: string;

  // Who planned it, copied from the login token.
  @Prop({ required: true })
  teacherId: string;

  @Prop({ default: '' })
  teacherName: string;
}

export const LessonSchema = SchemaFactory.createForClass(Lesson);
