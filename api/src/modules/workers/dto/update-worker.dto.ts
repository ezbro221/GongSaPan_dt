import { IsString, IsOptional, IsNumberString, IsIn, MinLength } from 'class-validator';

export class UpdateWorkerDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(['REGULAR', 'DAILY'])
  worker_type?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  trade_type?: string;

  @IsOptional()
  @IsNumberString()
  daily_wage?: string;

  @IsOptional()
  @IsString()
  bank_name?: string;

  @IsOptional()
  @IsString()
  bank_account?: string;
}
