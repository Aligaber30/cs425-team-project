import { IsIn, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';
import { GRADES, type GradeValue } from '../schemas/grade.schema.js';

export class CreateGradeDto {
  @IsMongoId()
  childId: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  subject: string;

  @IsIn(GRADES)
  grade: GradeValue;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  note?: string;
}
