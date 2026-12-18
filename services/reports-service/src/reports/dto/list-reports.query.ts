import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, Validate, ValidatorConstraint, type ValidatorConstraintInterface } from 'class-validator';
import { isDay } from '../day.js';

@ValidatorConstraint({ name: 'isDay' })
class IsDayConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return isDay(value);
  }
  defaultMessage() {
    return 'day must be a date written as YYYY-MM-DD, for example 2026-12-18';
  }
}

// Query of GET /reports/classroom: which class (admins only; a teacher always gets their own) and which day.
export class ClassReportsQuery {
  /** The day, YYYY-MM-DD. Default: today. */
  @IsOptional()
  @Validate(IsDayConstraint)
  day?: string;

  /** Only for admins: which class. A teacher always gets their own class. */
  @IsOptional()
  @IsString()
  classroom?: string;
}

export const DEFAULT_DAYS = 14;
export const MAX_DAYS = 60;

// Query of GET /reports/child/:childId and GET /reports/my-children: how many days back.
export class RecentReportsQuery {
  /** How many days back, today included: 1 to 60 (default 14). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_DAYS)
  days?: number;
}
