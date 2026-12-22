import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn } from 'class-validator';

export class FriendRequestDto {
  @ApiProperty({ example: 'friend@example.com' })
  @IsEmail()
  email: string;
}

export class RespondFriendDto {
  @ApiProperty({ enum: ['accept', 'decline'] })
  @IsIn(['accept', 'decline'])
  action: 'accept' | 'decline';
}
