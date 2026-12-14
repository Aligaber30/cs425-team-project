import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { createFakeAttendanceModel } from '../../test/helpers/fake-attendance-model.js';
import type { ChildrenClient, ChildSummary } from '../children-client/children.client.js';
import { AttendanceService, dayRange } from './attendance.service.js';
import type { Attendance } from './schemas/attendance.schema.js';

const mariam: ChildSummary = {
  _id: '665f1c2e9b1e8a0012345678',
  code: 'WWS-0001',
  name: 'Mariam',
  classroom: 'Butterflies',
  parentId: 'p1',
};
const MISSING_ID = '000000000000000000000000';

describe('AttendanceService', () => {
  let model: ReturnType<typeof createFakeAttendanceModel>;
  let children: { findByCode: ReturnType<typeof vi.fn> };
  let service: AttendanceService;

  const at = (iso: string) => vi.setSystemTime(new Date(iso));

  beforeEach(() => {
    vi.useFakeTimers();
    at('2026-12-14T08:00:00');
    model = createFakeAttendanceModel();
    children = { findByCode: vi.fn().mockResolvedValue(mariam) };
    service = new AttendanceService(
      model as unknown as Model<Attendance>,
      children as unknown as ChildrenClient,
    );
  });

  afterEach(() => vi.useRealTimers());

  describe('records made by hand', () => {
    it('creates a record with empty check-in and check-out times', async () => {
      const r = await service.create({ childId: 'c1', date: new Date(), status: 'absent' });
      expect(r).toMatchObject({ childId: 'c1', status: 'absent', checkInTime: null, checkOutTime: null });
    });

    it('lists all records and one child\'s records, newest first', async () => {
      await service.create({ childId: 'c1', date: new Date('2026-12-10'), status: 'present' });
      await service.create({ childId: 'c2', date: new Date('2026-12-12'), status: 'absent' });
      await service.create({ childId: 'c1', date: new Date('2026-12-13'), status: 'absent' });
      const all = await service.findAll();
      expect(all.map((r) => r.childId)).toEqual(['c1', 'c2', 'c1']);
      expect(new Date(all[0].date).getDate()).toBe(13);
      const c1 = await service.findByChild('c1');
      expect(c1).toHaveLength(2);
      expect(await service.findByChild('nobody')).toEqual([]);
    });

    it('updates and deletes a record', async () => {
      const r = await service.create({ childId: 'c1', date: new Date(), status: 'absent' });
      const id = String(r._id);
      await expect(service.update(id, { status: 'present' })).resolves.toMatchObject({ status: 'present' });
      await expect(service.remove(id)).resolves.toMatchObject({ childId: 'c1' });
      expect(model.docs.size).toBe(0);
    });

    it('answers 404 for an id that does not exist', async () => {
      await expect(service.update(MISSING_ID, {})).rejects.toThrow(new NotFoundException('Record not found'));
      await expect(service.remove(MISSING_ID)).rejects.toThrow(NotFoundException);
    });

    it('answers 400 for a malformed id, before the database is asked', async () => {
      await expect(service.update('abc', {})).rejects.toThrow(new BadRequestException('Invalid id: abc'));
      await expect(service.remove('abc')).rejects.toThrow(BadRequestException);
    });
  });

  describe('QR scan', () => {
    it('asks children-service for the code and passes the login token on', async () => {
      await service.scan('WWS-0001', 'Bearer teacher-token');
      expect(children.findByCode).toHaveBeenCalledWith('WWS-0001', 'Bearer teacher-token');
    });

    it('first scan of the day: creates a present record and checks in', async () => {
      const r = await service.scan('WWS-0001');
      expect(r.action).toBe('check-in');
      expect(r.message).toBe('Mariam checked in successfully.');
      expect(r.child).toEqual({ _id: mariam._id, code: 'WWS-0001', name: 'Mariam', classroom: 'Butterflies' });
      expect(r.attendance).toMatchObject({ childId: mariam._id, status: 'present', checkOutTime: null });
      expect(new Date(r.attendance.checkInTime!).toISOString()).toBe(new Date('2026-12-14T08:00:00').toISOString());
    });

    it('second scan: checks out', async () => {
      await service.scan('WWS-0001');
      at('2026-12-14T14:30:00');
      const r = await service.scan('WWS-0001');
      expect(r.action).toBe('check-out');
      expect(r.message).toBe('Mariam checked out successfully.');
      expect(new Date(r.attendance.checkOutTime!).getHours()).toBe(14);
      expect(model.docs.size).toBe(1);
    });

    it('third scan: already complete, nothing changes', async () => {
      await service.scan('WWS-0001');
      at('2026-12-14T14:30:00');
      const out = await service.scan('WWS-0001');
      at('2026-12-14T15:00:00');
      const r = await service.scan('WWS-0001');
      expect(r.action).toBe('already-complete');
      expect(r.message).toBe('Mariam already checked in and out today.');
      expect(r.attendance.checkOutTime).toEqual(out.attendance.checkOutTime);
    });

    it('a child marked absent today becomes present and is checked in', async () => {
      await service.create({ childId: mariam._id, date: new Date('2026-12-14T07:00:00'), status: 'absent' });
      const r = await service.scan('WWS-0001');
      expect(r.action).toBe('check-in');
      expect(r.attendance).toMatchObject({ status: 'present', checkOutTime: null });
      expect(r.attendance.checkInTime).not.toBeNull();
      expect(model.docs.size).toBe(1);
    });

    it('a present record without a check-in time gets one', async () => {
      await service.create({ childId: mariam._id, date: new Date('2026-12-14T07:00:00'), status: 'present' });
      const r = await service.scan('WWS-0001');
      expect(r.action).toBe('check-in');
      expect(r.attendance.checkInTime).not.toBeNull();
      expect(model.docs.size).toBe(1);
    });

    it("yesterday's record does not count: a new day starts with a new record", async () => {
      at('2026-12-13T08:00:00');
      await service.scan('WWS-0001');
      await service.scan('WWS-0001');
      at('2026-12-14T08:00:00');
      const r = await service.scan('WWS-0001');
      expect(r.action).toBe('check-in');
      expect(model.docs.size).toBe(2);
    });

    it('an unknown code creates nothing', async () => {
      children.findByCode.mockRejectedValue(new NotFoundException('No child found for code "NOPE"'));
      await expect(service.scan('NOPE')).rejects.toThrow('No child found for code "NOPE"');
      expect(model.docs.size).toBe(0);
    });
  });

  it('dayRange covers the whole day', () => {
    const { start, end } = dayRange(new Date('2026-12-14T13:45:00'));
    expect([start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds()]).toEqual([0, 0, 0, 0]);
    expect([end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds()]).toEqual([23, 59, 59, 999]);
    expect(start.getDate()).toBe(14);
    expect(end.getDate()).toBe(14);
  });
});
