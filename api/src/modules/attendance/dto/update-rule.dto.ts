import { IsString, IsNumberString, IsOptional } from 'class-validator';

export class UpdateRuleDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsNumberString()
  weight?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
