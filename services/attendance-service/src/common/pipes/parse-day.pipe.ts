import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// Turns an optional "?date=2026-12-14" query into a Date at midnight of that day
// (server time), so GET /attendance?date=... can list one day, such as today's
// scans on the teacher's page. No date -> undefined (all records).
@Injectable()
export class ParseDayPipe implements PipeTransform<string | undefined, Date | undefined> {
  transform(value: string | undefined): Date | undefined {
    if (value === undefined || value === '') return undefined;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const day = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
    // new Date(2026, 1, 31) silently becomes 3 March, so check the parts survived.
    if (!day || day.getMonth() !== Number(match![2]) - 1 || day.getDate() !== Number(match![3])) {
      throw new BadRequestException(`date must be a day like 2026-12-14, got "${value}"`);
    }
    return day;
  }
}
