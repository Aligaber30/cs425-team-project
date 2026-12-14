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
} from '@nestjs/common';
import { AttendanceService } from './attendance.service.js';
import { CreateAttendanceDto } from './dto/create-attendance.dto.js';
import { ScanDto } from './dto/scan.dto.js';
import { UpdateAttendanceDto } from './dto/update-attendance.dto.js';

// Lists are plain arrays (newest first), single routes return the record itself.
// The login guard and roles are added in Task 4.
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // Create a record by hand, e.g. mark a child absent.
  @Post()
  create(@Body() dto: CreateAttendanceDto) {
    return this.attendanceService.create(dto);
  }

  // A teacher scans a child's QR code: { "code": "WWS-0001" }.
  // The teacher's login token is passed on to children-service.
  @Post('scan')
  @HttpCode(200)
  scan(@Body() dto: ScanDto, @Headers('authorization') authorization?: string) {
    return this.attendanceService.scan(dto.code, authorization);
  }

  @Get()
  findAll() {
    return this.attendanceService.findAll();
  }

  @Get('child/:childId')
  findByChild(@Param('childId') childId: string) {
    return this.attendanceService.findByChild(childId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAttendanceDto) {
    return this.attendanceService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.attendanceService.remove(id);
  }
}
