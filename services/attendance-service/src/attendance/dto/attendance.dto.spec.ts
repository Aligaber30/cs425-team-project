import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateAttendanceDto } from './create-attendance.dto.js';
import { ScanDto } from './scan.dto.js';
import { UpdateAttendanceDto } from './update-attendance.dto.js';

// The same checks the global ValidationPipe runs on each request.
function errorsOf<T extends object>(cls: new () => T, body: object): string[] {
  const dto = plainToInstance(cls, body);
  return validateSync(dto, { whitelist: true }).flatMap((e) =>
    Object.values(e.constraints ?? {}),
  );
}

const valid = { childId: 'child-1', date: '2026-12-14', status: 'present' };

describe('CreateAttendanceDto', () => {
  it('accepts a valid record and turns date text into a Date', () => {
    expect(errorsOf(CreateAttendanceDto, valid)).toEqual([]);
    expect(plainToInstance(CreateAttendanceDto, valid).date).toBeInstanceOf(Date);
  });

  it('accepts check-in and check-out times', () => {
    expect(
      errorsOf(CreateAttendanceDto, {
        ...valid,
        checkInTime: '2026-12-14T08:05:00Z',
        checkOutTime: '2026-12-14T14:30:00Z',
      }),
    ).toEqual([]);
  });

  it('requires childId, date and status', () => {
    const errors = errorsOf(CreateAttendanceDto, {});
    expect(errors).toEqual(
      expect.arrayContaining([
        'childId should not be empty',
        'date must be a valid date',
        'status must be present or absent',
      ]),
    );
  });

  it('rejects a status other than present or absent', () => {
    expect(errorsOf(CreateAttendanceDto, { ...valid, status: 'late' })).toEqual([
      'status must be present or absent',
    ]);
  });

  it('rejects dates that are not dates', () => {
    expect(errorsOf(CreateAttendanceDto, { ...valid, date: 'yesterday' })).toEqual([
      'date must be a valid date',
    ]);
    expect(errorsOf(CreateAttendanceDto, { ...valid, checkInTime: 'soon' })).toEqual([
      'checkInTime must be a valid date',
    ]);
  });
});

describe('UpdateAttendanceDto', () => {
  it('accepts an empty or partial update', () => {
    expect(errorsOf(UpdateAttendanceDto, {})).toEqual([]);
    expect(errorsOf(UpdateAttendanceDto, { status: 'absent' })).toEqual([]);
  });

  it('still validates the fields it is given', () => {
    expect(errorsOf(UpdateAttendanceDto, { status: 'late' })).toEqual([
      'status must be present or absent',
    ]);
  });
});

describe('ScanDto', () => {
  it('accepts a code', () => {
    expect(errorsOf(ScanDto, { code: 'WWS-0001' })).toEqual([]);
  });

  it('requires a code', () => {
    expect(errorsOf(ScanDto, {})).toContain('QR code value is required');
    expect(errorsOf(ScanDto, { code: '' })).toContain('QR code value is required');
  });
});
