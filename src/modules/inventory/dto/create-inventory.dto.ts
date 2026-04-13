import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateInventoryDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsOptional()
  @IsString()
  serialNumber?: string;

  @IsOptional()
  @IsString()
  condition?: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  totalQuantity: number;

  @IsOptional()
  @IsString()
  location?: string;
}
