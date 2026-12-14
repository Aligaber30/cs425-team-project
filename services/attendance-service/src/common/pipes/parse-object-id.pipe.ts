import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// Checks that a route parameter looks like a MongoDB id (24 hex characters), so a
// bad id like /attendance/abc gets a clear 400 before the database is asked.
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[0-9a-fA-F]{24}$/.test(value)) {
      throw new BadRequestException(`Invalid id: ${value}`);
    }
    return value;
  }
}
