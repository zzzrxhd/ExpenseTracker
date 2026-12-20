import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto, UpdateExpenseDto } from './dto/expense.dto';

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  private monthRange(month?: string) {
    if (!month) return undefined;
    const [y, m] = month.split('-').map(Number);
    return { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) };
  }

  private async assertCategory(userId: number, categoryId: number) {
    const cat = await this.prisma.category.findFirst({ where: { id: categoryId, userId } });
    if (!cat) throw new BadRequestException('Invalid category');
  }

  async create(userId: number, dto: CreateExpenseDto) {
    await this.assertCategory(userId, dto.categoryId);
    return this.prisma.expense.create({
      data: {
        userId,
        categoryId: dto.categoryId,
        amount: dto.amount,
        note: dto.note,
        spentAt: dto.spentAt ? new Date(dto.spentAt) : undefined,
      },
      include: { category: true },
    });
  }

  list(userId: number, month?: string) {
    return this.prisma.expense.findMany({
      where: { userId, spentAt: this.monthRange(month) },
      include: { category: true },
      orderBy: { spentAt: 'desc' },
    });
  }

  async update(userId: number, id: number, dto: UpdateExpenseDto) {
    const found = await this.prisma.expense.findFirst({ where: { id, userId } });
    if (!found) throw new NotFoundException('Expense not found');
    if (dto.categoryId) await this.assertCategory(userId, dto.categoryId);

    return this.prisma.expense.update({
      where: { id },
      data: {
        categoryId: dto.categoryId,
        amount: dto.amount,
        note: dto.note,
        spentAt: dto.spentAt ? new Date(dto.spentAt) : undefined,
      },
      include: { category: true },
    });
  }

  async remove(userId: number, id: number) {
    const found = await this.prisma.expense.findFirst({ where: { id, userId } });
    if (!found) throw new NotFoundException('Expense not found');
    await this.prisma.expense.delete({ where: { id } });
    return { deleted: true };
  }

  async summary(userId: number, month?: string) {
    const where = { userId, spentAt: this.monthRange(month) };
    const groups = await this.prisma.expense.groupBy({
      by: ['categoryId'],
      where,
      _sum: { amount: true },
    });
    const categories = await this.prisma.category.findMany({ where: { userId } });
    const names = new Map(categories.map((c) => [c.id, c.name]));

    const byCategory = groups
      .map((g) => ({
        categoryId: g.categoryId,
        category: names.get(g.categoryId) ?? 'Unknown',
        total: g._sum.amount ?? 0,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      month: month ?? 'all',
      total: byCategory.reduce((sum, c) => sum + c.total, 0),
      byCategory,
    };
  }
}