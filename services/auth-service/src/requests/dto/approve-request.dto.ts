import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ApproveRequestDto {
  // Required when the request is from a teacher.
  @IsOptional()
  @IsString()
  @MaxLength(60)
  classroom?: string;
}
