import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const MOODS = ['happy', 'calm', 'tired', 'upset', 'unwell'] as const;
export type Mood = (typeof MOODS)[number];
export const NOTE_MAX_LENGTH = 1000;
export const NEEDS_MAX_LENGTH = 300;

// A teacher's report on one child's day. There is at most one per child per day: writing again
// for the same day updates it.
@Schema({ timestamps: true })
export class Report {
  // The child's _id in children-service (Hala). The child itself is never copied here.
  @Prop({ required: true })
  childId: string;

  // The day the report is about, as text ("2026-12-18"), so a time zone can never move it to another day.
  @Prop({ required: true })
  day: string;

  // A copy of the child's name and class at the time of writing, so a class's reports can be listed
  // without asking children-service for every row. children-service stays the source of truth.
  @Prop({ required: true, trim: true })
  childName: string;

  @Prop({ required: true, trim: true })
  classroom: string;

  @Prop({ type: String, required: true, enum: MOODS })
  mood: Mood;

  // How the day went, in the teacher's words.
  @Prop({ required: true, trim: true, maxlength: NOTE_MAX_LENGTH })
  note: string;

  // Something the family should bring or do, for example "Please pack spare clothes".
  @Prop({ default: '', trim: true, maxlength: NEEDS_MAX_LENGTH })
  needs: string;

  // The teacher who wrote or last changed it, from the login token.
  @Prop({ required: true })
  teacherId: string;

  @Prop({ required: true, trim: true })
  teacherName: string;

  // Set by MongoDB (timestamps: true). Declared here only so TypeScript knows them.
  createdAt?: Date;
  updatedAt?: Date;
}

export type ReportDocument = HydratedDocument<Report>;
export const ReportSchema = SchemaFactory.createForClass(Report);

// One report per child per day, and "this child's reports, newest first".
ReportSchema.index({ childId: 1, day: -1 }, { unique: true });
// "Today's reports of this class" for the teacher's page.
ReportSchema.index({ classroom: 1, day: -1 });
