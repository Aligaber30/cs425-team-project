import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';

// Turns a bad id in the URL into a clear 400 error instead of a database crash.
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidObjectId(value))
      throw new BadRequestException(`"${value}" is not a valid id`);
    return value;
  }
}
