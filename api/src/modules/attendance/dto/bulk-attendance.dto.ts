import { Type } from 'class-transformer';
import {
  IsString, IsDateString, IsArray, ValidateNested, IsOptional, ArrayMinSize,
} from 'class-validator';

export class AttendanceRecordItemDto {
  @IsString()
  worker_id: string;

  @IsString()
  attendance_code: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class BulkAttendanceDto {
  @IsString()
  site_id: string;

  @IsDateString()
  work_date: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordItemDto)
  records: AttendanceRecordItemDto[];
}
