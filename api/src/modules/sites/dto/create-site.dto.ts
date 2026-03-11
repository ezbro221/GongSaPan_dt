import { IsString, IsOptional, IsDateString, IsNumberString, IsIn, MinLength } from 'class-validator';

export class CreateSiteDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsDateString()
  start_date?: string;

  @IsOptional()
  @IsDateString()
  end_date?: string;

  @IsOptional()
  @IsNumberString()
  contract_amount?: string;

  @IsOptional()
  @IsIn(['PLANNING', 'ACTIVE', 'PAUSED', 'COMPLETED'])
  status?: string;
}
