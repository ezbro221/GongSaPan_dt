import { IsString, IsNumberString, IsOptional, MinLength, MaxLength } from 'class-validator';

export class CreateRuleDto {
  @IsString()
  @MaxLength(10)
  code: string;

  @IsString()
  @MinLength(1)
  label: string;

  @IsNumberString()
  weight: string;

  @IsOptional()
  @IsString()
  description?: string;
}
