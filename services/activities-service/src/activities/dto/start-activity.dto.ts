import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';

export class StartActivityDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  classroom: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  title: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsInt()
  @Min(1)
  @Max(180)
  durationMinutes: number;
}
