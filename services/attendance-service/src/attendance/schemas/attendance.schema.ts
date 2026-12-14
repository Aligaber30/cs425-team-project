import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AttendanceDocument = HydratedDocument<Attendance>;

export const ATTENDANCE_STATUSES = ['present', 'absent'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

// One child's attendance on one day. Same fields as the old app's models/attendance.js.
// Changed: childId is a plain string (the child's _id in children-service) instead of
// an ObjectId reference, because children live in another service's database.
@Schema({ timestamps: true })
export class Attendance {
  @Prop({ required: true, trim: true, index: true })
  childId: string;

  @Prop({ required: true })
  date: Date;

  @Prop({ type: String, required: true, enum: ATTENDANCE_STATUSES })
  status: AttendanceStatus;

  @Prop({ type: Date, default: null })
  checkInTime: Date | null;

  @Prop({ type: Date, default: null })
  checkOutTime: Date | null;
}

export const AttendanceSchema = SchemaFactory.createForClass(Attendance);

// The scan looks up "this child, today" on every QR scan.
AttendanceSchema.index({ childId: 1, date: 1 });
