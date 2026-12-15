import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { IsDate, IsIn, IsOptional } from 'class-validator';
import { NAP_QUALITIES, type NapQuality } from '../schemas/nap.schema.js';
import { CreateNapDto } from './create-nap.dto.js';

// Body of PATCH /naps/:id: fix any detail of a nap. The child cannot be changed.
export class UpdateNapDto extends PartialType(OmitType(CreateNapDto, ['childId'] as const)) {
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'endedAt must be a valid date' })
  endedAt?: Date;

  @IsOptional()
  @IsIn(NAP_QUALITIES, { message: 'quality must be restful, restless or short' })
  quality?: NapQuality;
}
