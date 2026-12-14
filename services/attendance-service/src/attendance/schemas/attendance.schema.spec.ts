import mongoose from 'mongoose';
import { Attendance, AttendanceSchema } from './attendance.schema.js';

// Checks the schema rules without a database: validateSync runs the same checks
// Mongoose runs before saving.
const AttendanceModel = mongoose.model(Attendance.name, AttendanceSchema);

describe('Attendance schema', () => {
  it('fills checkInTime and checkOutTime with null and adds timestamps', () => {
    const doc = new AttendanceModel({ childId: 'c1', date: new Date(), status: 'absent' });
    expect(doc.validateSync()).toBeUndefined();
    expect(doc.checkInTime).toBeNull();
    expect(doc.checkOutTime).toBeNull();
    expect(AttendanceSchema.get('timestamps')).toBe(true);
  });

  it('requires childId, date and status', () => {
    const errors = new AttendanceModel({}).validateSync()?.errors ?? {};
    expect(Object.keys(errors).sort()).toEqual(['childId', 'date', 'status']);
  });

  it('only allows present or absent', () => {
    const doc = new AttendanceModel({ childId: 'c1', date: new Date(), status: 'late' });
    expect(doc.validateSync()?.errors.status).toBeDefined();
  });

  it('stores childId as plain text, not a database reference', () => {
    expect(AttendanceSchema.path('childId').instance).toBe('String');
  });

  it('has an index for looking up one child on one day', () => {
    expect(AttendanceSchema.indexes()).toContainEqual([{ childId: 1, date: 1 }, {}]);
  });
});
