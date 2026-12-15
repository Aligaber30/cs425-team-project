import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// Turns an optional "?since=2026-12-14T08:05:00.000Z" query into a Date.
// The parent's page asks "what is new since my last check?" every few seconds
// (short polling), so the server only sends the records created after that moment.
// No value -> undefined (everything).
@Injectable()
export class ParseSincePipe implements PipeTransform<string | undefined, Date | undefined> {
  transform(value: string | undefined): Date | undefined {
    if (value === undefined || value === '') return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`since must be a date and time, got "${value}"`);
    }
    return date;
  }
}
