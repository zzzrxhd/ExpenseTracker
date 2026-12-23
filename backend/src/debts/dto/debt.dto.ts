import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateDebtDto {
  @ApiProperty({ example: 2, description: 'Your friend (user id)' })
  @IsInt()
  friendId: number;

  @ApiProperty({ enum: ['LENT', 'BORROWED'], description: 'LENT = you lent money, BORROWED = you borrowed' })
  @IsIn(['LENT', 'BORROWED'])
  direction: 'LENT' | 'BORROWED';

  @ApiProperty({ example: 50000, description: 'Centavos (50000 = ₱500.00)' })
  @IsInt()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 'Lunch money' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class DisputeDebtDto {
  @ApiPropertyOptional({ example: 'It was only ₱300' })
  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateRepaymentDto {
  @ApiProperty({ example: 20000, description: 'Centavos' })
  @IsInt()
  @Min(1)
  amount: number;
}