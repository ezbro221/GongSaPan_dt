import { IsString, IsOptional, IsDateString, IsNumberString } from 'class-validator';

export class AssignWorkerDto {
  @IsString()
  worker_id: string;

  @IsOptional()
  @IsDateString()
  assigned_date?: string;

  @IsOptional()
  @IsNumberString()
  daily_wage_override?: string;
}
