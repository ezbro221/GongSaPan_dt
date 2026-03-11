import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReopenPeriodDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
