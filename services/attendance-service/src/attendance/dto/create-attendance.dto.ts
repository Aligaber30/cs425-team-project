import { Type } from 'class-transformer';
import { IsDate, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ATTENDANCE_STATUSES, type AttendanceStatus } from '../schemas/attendance.schema.js';

// Body of POST /attendance (a record made by hand, e.g. marking a child absent).
// Dates may be sent as text such as "2026-12-14" or "2026-12-14T08:05:00Z".
export class CreateAttendanceDto {
  @IsString()
  @IsNotEmpty()
  childId: string;

  @Type(() => Date)
  @IsDate({ message: 'date must be a valid date' })
  date: Date;

  @IsIn(ATTENDANCE_STATUSES, { message: 'status must be present or absent' })
  status: AttendanceStatus;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'checkInTime must be a valid date' })
  checkInTime?: Date | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'checkOutTime must be a valid date' })
  checkOutTime?: Date | null;
}
