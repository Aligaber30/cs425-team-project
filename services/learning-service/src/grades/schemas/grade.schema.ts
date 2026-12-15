import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type GradeDocument = HydratedDocument<Grade>;

export const GRADES = ['excellent', 'very good', 'good', 'needs practice'] as const;
export type GradeValue = (typeof GRADES)[number];

@Schema({ timestamps: true })
export class Grade {
  // The child's _id in children-service. Only the id is kept: the child belongs to that service.
  @Prop({ required: true, index: true })
  childId: string;

  @Prop({ required: true, trim: true })
  subject: string;

  @Prop({ type: String, required: true, enum: GRADES })
  grade: GradeValue;

  @Prop({ default: '' })
  note: string;

  // Who gave it, copied from the login token.
  @Prop({ required: true })
  teacherId: string;

  @Prop({ default: '' })
  teacherName: string;
}

export const GradeSchema = SchemaFactory.createForClass(Grade);
