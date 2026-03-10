import { IsString, IsOptional, IsDateString, IsNumberString } from 'class-validator';

export class CreateMaterialDto {
  @IsString()
  site_id: string;

  @IsOptional()
  @IsString()
  supplier_id?: string;

  @IsString()
  material_name: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsNumberString()
  quantity: string;

  @IsNumberString()
  unit_price: string;

  @IsDateString()
  entry_date: string;

  @IsOptional()
  @IsString()
  note?: string;
}
