import { IsEmail, IsIn, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(72)
  password: string;

  // Public sign-up is only for parents and teachers. Admins are created by an admin.
  @IsIn(['parent', 'teacher'], { message: 'role must be parent or teacher' })
  role: 'parent' | 'teacher';
}
