import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

// An applicant proves who they are with the email and password they signed up with.
export class LookupRequestDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password: string;
}
