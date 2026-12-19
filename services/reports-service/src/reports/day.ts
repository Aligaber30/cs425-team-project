import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-18" for a date, in UTC. */
export function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The nursery's day for a moment in time: the date in Cairo ("2026-12-18"). */
export function cairoDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(date);
}

/** The day `n` days before `day` ("2026-12-18", 2 -> "2026-12-16"). */
export function daysBefore(day: string, n: number): string {
  const at = new Date(`${day}T00:00:00.000Z`);
  at.setUTCDate(at.getUTCDate() - n);
  return toDay(at);
}

/** True for a real calendar day written as YYYY-MM-DD (2026-02-30 is refused). */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY.test(value)) return false;
  const at = new Date(`${value}T00:00:00.000Z`);
  // Month 13 gives an invalid date; 2026-02-30 rolls over to March, so it no longer reads the same.
  return !Number.isNaN(at.getTime()) && toDay(at) === value;
}

// Checks the :day in an address. A report may be about today or an earlier day, never a later one.
// "Today" allows one extra day, because the nursery's time zone (Cairo) is ahead of the server's (UTC).
@Injectable()
export class ParseDayPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isDay(value)) {
      throw new BadRequestException(`Invalid day: ${String(value)}. Use YYYY-MM-DD, for example 2026-12-18`);
    }
    if (value > daysBefore(toDay(new Date()), -1)) {
      throw new BadRequestException('A report cannot be about a day that has not happened yet');
    }
    return value;
  }
}
