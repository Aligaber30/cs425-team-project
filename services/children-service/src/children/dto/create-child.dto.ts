import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

// The same required fields the old createChild controller checked by hand:
// id (now code), name, age, parentId and classroom. photoUrl stays optional.
export class CreateChildDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  // Accepts "4" from a form as well as 4.
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  age: number;

  @IsString()
  @IsNotEmpty()
  parentId: string;

  @IsString()
  @IsNotEmpty()
  classroom: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;
}
