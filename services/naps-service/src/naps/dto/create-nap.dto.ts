import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// Body of POST /naps: the child falls asleep. startedAt is optional: no value means "now".
export class CreateNapDto {
  @IsString()
  @IsNotEmpty()
  childId: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'startedAt must be a valid date' })
  startedAt?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
