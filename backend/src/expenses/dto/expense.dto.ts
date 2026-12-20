import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateExpenseDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  categoryId: number;

  @ApiProperty({ example: 15050, description: 'Amount in centavos (15050 = ₱150.50)' })
  @IsInt()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 'Lunch' })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({ example: '2026-12-20T12:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  spentAt?: string;
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {}