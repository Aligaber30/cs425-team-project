import { BadRequestException } from '@nestjs/common';
import { daysBefore, isDay, ParseDayPipe, toDay } from './day.js';

describe('days', () => {
  it('toDay writes a date as YYYY-MM-DD in UTC', () => {
    expect(toDay(new Date('2026-12-18T23:30:00.000Z'))).toBe('2026-12-18');
  });

  it('daysBefore crosses months and years, and a negative count goes forward', () => {
    expect(daysBefore('2026-03-01', 1)).toBe('2026-02-28');
    expect(daysBefore('2027-01-01', 1)).toBe('2026-12-31');
    expect(daysBefore('2026-12-18', -1)).toBe('2026-12-19');
  });

  it('isDay accepts only real calendar days', () => {
    expect(isDay('2028-02-29')).toBe(true);
    for (const bad of ['2026-02-30', '2026-13-01', '2026-00-10', '2026-1-5', '18-12-2026', '', 20261218, undefined]) {
      expect(isDay(bad)).toBe(false);
    }
  });

  it('ParseDayPipe lets today and tomorrow through (Cairo is ahead of UTC) but not later', () => {
    const pipe = new ParseDayPipe();
    const today = toDay(new Date());
    expect(pipe.transform(today)).toBe(today);
    expect(pipe.transform(daysBefore(today, -1))).toBe(daysBefore(today, -1));
    expect(() => pipe.transform(daysBefore(today, -2))).toThrow(BadRequestException);
    expect(() => pipe.transform('2026-13-01')).toThrow(BadRequestException);
  });
});
