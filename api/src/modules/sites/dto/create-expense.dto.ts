import { IsString, IsNumber, IsOptional, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateExpenseDto {
  @IsString()
  label: string;

  @Type(() => Number)
  @IsNumber()
  amount: number;

  @IsDateString()
  expense_date: string;

  @IsOptional()
  @IsString()
  note?: string;
}
