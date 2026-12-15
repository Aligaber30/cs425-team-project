import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectRequestDto {
  // Why the request was rejected. The applicant sees it (after proving who they are) and can fix the request.
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
