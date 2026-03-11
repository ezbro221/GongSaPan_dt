import { IsString, IsOptional, IsDateString, IsEnum, IsNumberString, MinLength } from 'class-validator';
import { SiteStatus } from '@prisma/client';

export class UpdateSiteDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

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
  @IsEnum(SiteStatus)
  status?: SiteStatus;

  @IsOptional()
  @IsNumberString()
  contract_amount?: string;
}
