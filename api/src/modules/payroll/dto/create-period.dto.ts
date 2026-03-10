import { IsDateString } from 'class-validator';

export class CreatePeriodDto {
  @IsDateString()
  period_start: string;

  @IsDateString()
  period_end: string;
}
