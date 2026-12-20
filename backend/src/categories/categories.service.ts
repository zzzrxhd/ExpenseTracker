import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  list(userId: number) {
    return this.prisma.category.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    });
  }

  async create(userId: number, name: string) {
    const exists = await this.prisma.category.findUnique({
      where: { userId_name: { userId, name } },
    });
    if (exists) throw new ConflictException('Category already exists');
    return this.prisma.category.create({ data: { userId, name } });
  }
}