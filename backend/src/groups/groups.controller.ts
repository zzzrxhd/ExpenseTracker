import {
  Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/current-user.decorator';
import {
  AddMembersDto, CreateGroupDto, CreateSettlementDto, CreateSharedExpenseDto,
} from './dto/group.dto';
import { GroupsService } from './groups.service';

@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('groups')
export class GroupsController {
  constructor(private groups: GroupsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateGroupDto) {
    return this.groups.create(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.groups.list(user.userId);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.groups.detail(user.userId, id);
  }

  @Post(':id/members')
  addMembers(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddMembersDto,
  ) {
    return this.groups.addMembers(user.userId, id, dto.userIds);
  }

  @Post(':id/expenses')
  addExpense(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateSharedExpenseDto,
  ) {
    return this.groups.addExpense(user.userId, id, dto);
  }

  @Post(':id/expenses/:expenseId/dispute')
  dispute(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('expenseId', ParseIntPipe) expenseId: number,
  ) {
    return this.groups.dispute(user.userId, id, expenseId);
  }

  @Post(':id/expenses/:expenseId/resolve')
  resolve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('expenseId', ParseIntPipe) expenseId: number,
  ) {
    return this.groups.resolve(user.userId, id, expenseId);
  }

  @Post(':id/settlements')
  settle(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateSettlementDto,
  ) {
    return this.groups.settle(user.userId, id, dto);
  }
}