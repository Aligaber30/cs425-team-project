import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';
import { MOODS, NEEDS_MAX_LENGTH, NOTE_MAX_LENGTH, type Mood } from '../schemas/report.schema.js';

// Body of PUT /reports/child/:childId/:day. The child and the day come from the address, and the
// teacher from the login token, never from the body.
export class SaveReportDto {
  /** How the child felt most of the day. */
  @IsIn(MOODS, { message: `mood must be one of: ${MOODS.join(', ')}` })
  mood: Mood;

  /** How the day went, 1 to 1000 characters. */
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please write how the day went' })
  @MaxLength(NOTE_MAX_LENGTH, { message: `The note can be at most ${NOTE_MAX_LENGTH} characters` })
  note: string;

  /** Optional: something the family should bring or do, up to 300 characters. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(NEEDS_MAX_LENGTH, { message: `"Needs" can be at most ${NEEDS_MAX_LENGTH} characters` })
  needs?: string;
}
