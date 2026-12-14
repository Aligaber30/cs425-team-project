import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// Used by auth-service when an admin approves a sign-up request.
// The password arrives already hashed, so the clear password never travels between services.
export class InternalCreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  passwordHash: string;

  @IsIn(['parent', 'teacher'])
  role: 'parent' | 'teacher';

  @IsOptional()
  @IsString()
  @MaxLength(60)
  classroom?: string;
}
