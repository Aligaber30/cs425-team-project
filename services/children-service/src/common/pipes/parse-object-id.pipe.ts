import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

// A MongoDB ObjectId is exactly 24 hexadecimal characters.
// (mongoose.isValidObjectId also accepts any 12-character string, so it is not used.)
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

// Used on the :id routes so a bad id returns 400 before the database is queried,
// instead of Mongoose throwing a CastError that would become a 500.
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (typeof value !== 'string' || !OBJECT_ID.test(value)) {
      throw new BadRequestException(`Invalid id: ${value}`);
    }
    return value;
  }
}
