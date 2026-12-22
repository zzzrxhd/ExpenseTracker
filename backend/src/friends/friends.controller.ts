import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/current-user.decorator';
import { FriendRequestDto, RespondFriendDto } from './dto/friend.dto';
import { FriendsService } from './friends.service';

@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private friends: FriendsService) {}

  @Post('request')
  request(@CurrentUser() user: AuthUser, @Body() dto: FriendRequestDto) {
    return this.friends.sendRequest(user.userId, dto.email);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.friends.list(user.userId);
  }

  @Patch(':id')
  respond(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondFriendDto,
  ) {
    return this.friends.respond(user.userId, id, dto.action);
  }
}