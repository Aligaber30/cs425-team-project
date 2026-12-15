import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ActivityDocument = HydratedDocument<Activity>;

// One thing a class did or is doing, such as "Finger painting, 20 minutes".
// There is no "live" field: an activity is live while endsAt is in the future, so it
// finishes by itself when the time is up. Ending it early moves endsAt to now.
@Schema({ timestamps: true })
export class Activity {
  @Prop({ required: true, trim: true })
  classroom: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ required: true, min: 1, max: 180 })
  durationMinutes: number;

  @Prop({ required: true })
  startedAt: Date;

  @Prop({ required: true })
  endsAt: Date;

  // Who started it, copied from the login token.
  @Prop({ required: true })
  teacherId: string;

  @Prop({ default: '' })
  teacherName: string;
}

export const ActivitySchema = SchemaFactory.createForClass(Activity);
// Every board asks "what is live in this class?" every few seconds.
ActivitySchema.index({ classroom: 1, endsAt: -1 });
