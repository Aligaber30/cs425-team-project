import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Role } from '../common/auth/role.decorator.js';
import { ParseDayPipe } from '../common/pipes/parse-day.pipe.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { AttendanceService } from './attendance.service.js';
import { CreateAttendanceDto } from './dto/create-attendance.dto.js';
import { ScanDto } from './dto/scan.dto.js';
import { UpdateAttendanceDto } from './dto/update-attendance.dto.js';

// Every route except GET /attendance/summary needs a login token from auth-service (401 without one) and one of the
// roles given in @Role(...) (403 otherwise):
//   admin   - everything
//   teacher - scan, create and update records, read all records
//   parent  - read only their own child's records
// Lists are plain arrays (newest first); single routes return the record itself.
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // Create a record by hand, e.g. mark a child absent.
  @Post()
  @Role('admin', 'teacher')
  create(@Body() dto: CreateAttendanceDto) {
    return this.attendanceService.create(dto);
  }

  // A teacher scans a child's QR code: { "code": "WWS-0001" }.
  // The teacher's login token is passed on to children-service.
  @Post('scan')
  @HttpCode(200)
  @Role('admin', 'teacher')
  scan(@Body() dto: ScanDto, @Headers('authorization') authorization?: string) {
    return this.attendanceService.scan(dto.code, authorization);
  }

  // GET /attendance                  -> all records
  // GET /attendance?date=2026-12-14  -> one day's records (e.g. today's scans)
  @Get()
  @Role('admin', 'teacher')
  findAll(@Query('date', ParseDayPipe) day?: Date) {
    return this.attendanceService.findAll(day);
  }

  // Today's counts for the whole nursery (no names, no ids). Open without a login, so the
  // frontend's parent/attendance page can rebuild it every 60 seconds (ISR).
  @Get('summary')
  summary() {
    return this.attendanceService.summary();
  }

  @Get('child/:childId')
  @Role('admin', 'teacher', 'parent')
  findByChild(
    @Param('childId') childId: string,
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.attendanceService.findByChild(childId, user, authorization);
  }

  @Patch(':id')
  @Role('admin', 'teacher')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateAttendanceDto) {
    return this.attendanceService.update(id, dto);
  }

  @Delete(':id')
  @Role('admin')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.attendanceService.remove(id);
  }
}
