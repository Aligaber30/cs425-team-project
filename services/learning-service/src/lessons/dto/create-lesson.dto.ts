import { IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';

export class CreateLessonDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  classroom: string;

  // The pattern fixes the form, IsISO8601 strict refuses days that do not exist (30 February).
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'day must look like 2026-12-16' })
  @IsISO8601({ strict: true }, { message: 'day must be a real calendar day' })
  day: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  subject: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string;
}
