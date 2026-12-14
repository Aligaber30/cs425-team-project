import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ChildrenClient, type ChildSummary } from '../children-client/children.client.js';
import { CreateAttendanceDto } from './dto/create-attendance.dto.js';
import { UpdateAttendanceDto } from './dto/update-attendance.dto.js';
import { Attendance } from './schemas/attendance.schema.js';

export type ScanAction = 'check-in' | 'check-out' | 'already-complete';

export interface ScanResult {
  action: ScanAction;
  message: string;
  child: Pick<ChildSummary, '_id' | 'code' | 'name' | 'classroom'>;
  attendance: Attendance;
}

const RECORD_NOT_FOUND = 'Record not found';
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

// "Today" runs from 00:00:00.000 to 23:59:59.999 in the server's time zone
// (set TZ=Africa/Cairo on the hosting platform so the day matches the nursery's).
export function dayRange(day: Date): { start: Date; end: Date } {
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

@Injectable()
export class AttendanceService {
  constructor(
    @InjectModel(Attendance.name) private readonly attendanceModel: Model<Attendance>,
    private readonly children: ChildrenClient,
  ) {}

  create(dto: CreateAttendanceDto) {
    return this.attendanceModel.create(dto);
  }

  // Newest first.
  findAll() {
    return this.attendanceModel.find().sort({ date: -1 }).exec();
  }

  findByChild(childId: string) {
    return this.attendanceModel.find({ childId }).sort({ date: -1 }).exec();
  }

  async update(id: string, dto: UpdateAttendanceDto) {
    assertObjectId(id);
    const record = await this.attendanceModel
      .findByIdAndUpdate(id, dto, { returnDocument: 'after', runValidators: true })
      .exec();
    if (!record) throw new NotFoundException(RECORD_NOT_FOUND);
    return record;
  }

  async remove(id: string) {
    assertObjectId(id);
    const record = await this.attendanceModel.findByIdAndDelete(id).exec();
    if (!record) throw new NotFoundException(RECORD_NOT_FOUND);
    return record;
  }

  // A teacher scans a child's QR code. Same rules as the old app, for today's record:
  //   no record yet                  -> create it as present, checked in now
  //   record marked absent           -> present, checked in now
  //   record with no check-in time   -> checked in now
  //   checked in, not checked out    -> checked out now
  //   checked in and out             -> nothing changes ("already-complete")
  async scan(code: string, authorization?: string): Promise<ScanResult> {
    const found = await this.children.findByCode(code, authorization);
    const child = { _id: found._id, code: found.code, name: found.name, classroom: found.classroom };
    const now = new Date();
    const { start, end } = dayRange(now);

    const today = await this.attendanceModel
      .findOne({ childId: child._id, date: { $gte: start, $lte: end } })
      .exec();

    if (!today) {
      const created = await this.attendanceModel.create({
        childId: child._id,
        date: now,
        status: 'present',
        checkInTime: now,
        checkOutTime: null,
      });
      return { action: 'check-in', message: `${child.name} checked in successfully.`, child, attendance: created };
    }

    const id = String((today as { _id: unknown })._id);
    if (today.status === 'absent' || !today.checkInTime) {
      const changes: Partial<Attendance> =
        today.status === 'absent'
          ? { status: 'present', checkInTime: now, checkOutTime: null }
          : { checkInTime: now };
      const updated = await this.save(id, changes);
      return { action: 'check-in', message: `${child.name} checked in successfully.`, child, attendance: updated };
    }

    if (!today.checkOutTime) {
      const updated = await this.save(id, { checkOutTime: now });
      return { action: 'check-out', message: `${child.name} checked out successfully.`, child, attendance: updated };
    }

    return {
      action: 'already-complete',
      message: `${child.name} already checked in and out today.`,
      child,
      attendance: today,
    };
  }

  private async save(id: string, changes: Partial<Attendance>) {
    const updated = await this.attendanceModel
      .findByIdAndUpdate(id, changes, { returnDocument: 'after' })
      .exec();
    if (!updated) throw new NotFoundException(RECORD_NOT_FOUND);
    return updated;
  }
}

function assertObjectId(id: string): void {
  if (!OBJECT_ID.test(id)) throw new BadRequestException(`Invalid id: ${id}`);
}
