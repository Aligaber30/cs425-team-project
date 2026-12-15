import { Type } from 'class-transformer';
import { IsDate, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { NAP_QUALITIES, type NapQuality } from '../schemas/nap.schema.js';

// Body of PATCH /naps/:id/end: the child wakes up. endedAt is optional: no value means "now".
export class EndNapDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'endedAt must be a valid date' })
  endedAt?: Date;

  @IsOptional()
  @IsIn(NAP_QUALITIES, { message: 'quality must be restful, restless or short' })
  quality?: NapQuality;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
