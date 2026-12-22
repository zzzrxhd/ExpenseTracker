import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize, IsArray, IsDateString, IsInt, IsOptional, IsString, Min, MinLength,
} from 'class-validator';

export class CreateGroupDto {
  @ApiProperty({ example: 'Baguio Trip' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiPropertyOptional({ type: [Number], example: [2, 3], description: 'User ids of friends' })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  memberIds?: number[];
}

export class AddMembersDto {
  @ApiProperty({ type: [Number], example: [4] })
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  userIds: number[];
}

export class CreateSharedExpenseDto {
  @ApiProperty({ example: 'Dinner at Mang Inasal' })
  @IsString()
  @MinLength(1)
  description: string;

  @ApiProperty({ example: 100000, description: 'Total in centavos (100000 = ₱1,000.00)' })
  @IsInt()
  @Min(1)
  amount: number;

  @ApiPropertyOptional({ example: 1, description: 'Who paid. Defaults to you.' })
  @IsOptional()
  @IsInt()
  paidById?: number;

  @ApiProperty({ type: [Number], example: [1, 2, 3], description: 'Who shares the cost' })
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  participantIds: number[];

  @ApiPropertyOptional({ example: '2026-12-20T12:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  spentAt?: string;
}

export class CreateSettlementDto {
  @ApiProperty({ example: 1, description: 'Who you are paying' })
  @IsInt()
  toUserId: number;

  @ApiProperty({ example: 33333, description: 'Amount in centavos' })
  @IsInt()
  @Min(1)
  amount: number;
}