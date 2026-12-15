import { BadRequestException } from '@nestjs/common';
import { ParseDayPipe } from './parse-day.pipe.js';
import { ParseObjectIdPipe } from './parse-object-id.pipe.js';
import { ParseSincePipe } from './parse-since.pipe.js';

describe('ParseObjectIdPipe', () => {
  const pipe = new ParseObjectIdPipe();

  it('lets a 24-character hex id through unchanged', () => {
    expect(pipe.transform('665f1c2e9b1e8a0012345678')).toBe('665f1c2e9b1e8a0012345678');
  });

  it.each(['abc', '665f1c2e9b1e8a001234567z', '665f1c2e9b1e8a00123456789'])('rejects %s with 400', (id) => {
    expect(() => pipe.transform(id)).toThrow(new BadRequestException(`Invalid id: ${id}`));
  });
});

describe('ParseDayPipe', () => {
  const pipe = new ParseDayPipe();

  it('turns 2026-12-14 into midnight of that day', () => {
    const day = pipe.transform('2026-12-14')!;
    expect([day.getFullYear(), day.getMonth(), day.getDate(), day.getHours()]).toEqual([2026, 11, 14, 0]);
  });

  it('no date means no filter', () => {
    expect(pipe.transform(undefined)).toBeUndefined();
    expect(pipe.transform('')).toBeUndefined();
  });

  it.each(['14-12-2026', 'today', '2026-02-31', '2026-13-01', '2026-12-14T08:00'])('rejects %s with 400', (v) => {
    expect(() => pipe.transform(v)).toThrow(BadRequestException);
  });
});

describe('ParseSincePipe', () => {
  const pipe = new ParseSincePipe();

  it('turns an ISO date and time into a Date', () => {
    expect(pipe.transform('2026-12-14T08:05:00.000Z')!.toISOString()).toBe('2026-12-14T08:05:00.000Z');
  });

  it('no value means no filter', () => {
    expect(pipe.transform(undefined)).toBeUndefined();
    expect(pipe.transform('')).toBeUndefined();
  });

  it('rejects text that is not a date with 400', () => {
    expect(() => pipe.transform('yesterday')).toThrow(BadRequestException);
  });
});
