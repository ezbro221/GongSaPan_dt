import { IsString, IsOptional, IsDateString, IsNumberString } from 'class-validator';

export class UpdateMaterialDto {
  @IsOptional()
  @IsString()
  material_name?: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsNumberString()
  quantity?: string;

  @IsOptional()
  @IsNumberString()
  unit_price?: string;

  @IsOptional()
  @IsDateString()
  entry_date?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
