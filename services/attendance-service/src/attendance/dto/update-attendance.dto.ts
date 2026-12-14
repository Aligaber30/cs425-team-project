import { PartialType } from '@nestjs/mapped-types';
import { CreateAttendanceDto } from './create-attendance.dto.js';

// Body of PATCH /attendance/:id: any of the create fields, each still validated.
export class UpdateAttendanceDto extends PartialType(CreateAttendanceDto) {}
