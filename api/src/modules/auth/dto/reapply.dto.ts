import { IsEmail, IsString, MinLength } from 'class-validator';

export class ReapplyDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  invite_code: string;
}
