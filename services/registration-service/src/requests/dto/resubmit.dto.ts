import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { LookupRequestDto } from './lookup-request.dto';

// A rejected applicant corrects their details and sends the request again.
// `email` and `password` identify the old request; the other fields are the corrected details.
export class ResubmitDto extends LookupRequestDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsIn(['parent', 'teacher'], { message: 'role must be parent or teacher' })
  role: 'parent' | 'teacher';

  // Set when the applicant used the wrong email (for example a school address is needed).
  @IsOptional()
  @IsEmail()
  newEmail?: string;

  // Optional: keep the old password by leaving this out.
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(72)
  newPassword?: string;
}
