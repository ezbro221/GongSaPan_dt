import { IsEmail, IsIn, IsOptional, IsString, MinLength, MaxLength } from 'class-validator';

export class RegisterDto {
  @IsIn(['OWNER', 'EMPLOYEE'])
  role: string;

  // OWNER only
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  company_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  slug?: string;

  // EMPLOYEE only
  @IsOptional()
  @IsString()
  invite_code?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}
