import { Controller } from '@nestjs/common';
import { AttendanceService } from './attendance.service.js';

// The routes are added in Task 3.
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}
}
