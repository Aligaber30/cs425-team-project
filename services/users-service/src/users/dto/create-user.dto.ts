import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsEmail()
  email: string;

  // bcrypt only reads the first 72 characters
  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(72)
  password: string;

  @IsIn(['parent', 'teacher', 'admin'])
  role: 'parent' | 'teacher' | 'admin';

  @IsOptional()
  @IsString()
  @MaxLength(60)
  classroom?: string;
}
