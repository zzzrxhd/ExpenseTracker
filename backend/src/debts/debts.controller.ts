import {
  Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/current-user.decorator';
import { CreateDebtDto, CreateRepaymentDto, DisputeDebtDto } from './dto/debt.dto';
import { DebtsService } from './debts.service';

@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('debts')
export class DebtsController {
  constructor(private debts: DebtsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDebtDto) {
    return this.debts.create(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.debts.list(user.userId);
  }

  // must stay above ':id' so "summary" isn't read as an id
  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.debts.summary(user.userId);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.debts.detail(user.userId, id);
  }

  @Post(':id/confirm')
  confirm(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.debts.confirm(user.userId, id);
  }

  @Post(':id/dispute')
  dispute(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DisputeDebtDto,
  ) {
    return this.debts.dispute(user.userId, id, dto?.reason);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.debts.cancel(user.userId, id);
  }

  @Post(':id/repayments')
  addRepayment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateRepaymentDto,
  ) {
    return this.debts.addRepayment(user.userId, id, dto.amount);
  }

  @Post(':id/repayments/:repaymentId/confirm')
  confirmRepayment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('repaymentId', ParseIntPipe) repaymentId: number,
  ) {
    return this.debts.respondRepayment(user.userId, id, repaymentId, 'confirm');
  }

  @Post(':id/repayments/:repaymentId/reject')
  rejectRepayment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('repaymentId', ParseIntPipe) repaymentId: number,
  ) {
    return this.debts.respondRepayment(user.userId, id, repaymentId, 'reject');
  }
}