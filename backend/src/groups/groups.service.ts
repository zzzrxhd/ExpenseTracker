import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FriendshipStatus, SplitStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateGroupDto,
  CreateSettlementDto,
  CreateSharedExpenseDto,
} from './dto/group.dto';
import { splitEqually } from './split.util';

type Transfer = { fromUserId: number; toUserId: number; amount: number };

const peso = (centavos: number) => `₱${(centavos / 100).toFixed(2)}`;
const unique = (ids: number[]) => [...new Set(ids)];

@Injectable()
export class GroupsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  // ---------- helpers ----------

  private async usersById(ids: number[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: unique(ids) } },
      select: { id: true, name: true, email: true },
    });
    return new Map(users.map((u) => [u.id, u]));
  }

  private async memberIdsOf(userId: number, groupId: number) {
    const members = await this.prisma.groupMember.findMany({ where: { groupId } });
    const ids = members.map((m) => m.userId);
    if (!ids.includes(userId)) throw new NotFoundException('Group not found');
    return ids;
  }

  private async assertFriends(userId: number, ids: number[]) {
    if (ids.length === 0) return;
    const rows = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userId, addresseeId: { in: ids } },
          { addresseeId: userId, requesterId: { in: ids } },
        ],
      },
    });
    const friendIds = new Set(
      rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId)),
    );
    if (ids.some((id) => !friendIds.has(id))) {
      throw new BadRequestException('You can only add people who are your friends');
    }
  }

  private async nameOf(userId: number) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    return u?.name ?? 'Someone';
  }

  // fewest payments that clear everyone's balance
  private suggest(net: Map<number, number>): Transfer[] {
    const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
    const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
    creditors.sort((a, b) => b.v - a.v);
    debtors.sort((a, b) => b.v - a.v);

    const out: Transfer[] = [];
    let i = 0;
    let j = 0;
    while (i < creditors.length && j < debtors.length) {
      const pay = Math.min(creditors[i].v, debtors[j].v);
      out.push({ fromUserId: debtors[j].id, toUserId: creditors[i].id, amount: pay });
      creditors[i].v -= pay;
      debtors[j].v -= pay;
      if (creditors[i].v === 0) i++;
      if (debtors[j].v === 0) j++;
    }
    return out;
  }

  // ---------- groups ----------

  async create(userId: number, dto: CreateGroupDto) {
    const memberIds = unique(dto.memberIds ?? []).filter((id) => id !== userId);
    await this.assertFriends(userId, memberIds);

    const group = await this.prisma.group.create({
      data: {
        name: dto.name,
        createdById: userId,
        members: { create: [userId, ...memberIds].map((id) => ({ userId: id })) },
      },
    });

    const me = await this.nameOf(userId);
    await Promise.all(
      memberIds.map((id) =>
        this.notifications.create(
          id, 'GROUP_ADDED', `${me} added you to "${group.name}"`, `/groups/${group.id}`,
        ),
      ),
    );
    return group;
  }

  async list(userId: number) {
    const groups = await this.prisma.group.findMany({
      where: { members: { some: { userId } } },
      include: { members: true },
      orderBy: { createdAt: 'desc' },
    });
    const users = await this.usersById(groups.flatMap((g) => g.members.map((m) => m.userId)));
    return groups.map((g) => ({
      id: g.id,
      name: g.name,
      createdAt: g.createdAt,
      members: g.members.map((m) => users.get(m.userId)).filter(Boolean),
    }));
  }

  async addMembers(userId: number, groupId: number, userIds: number[]) {
    const current = await this.memberIdsOf(userId, groupId);
    const newIds = unique(userIds).filter((id) => !current.includes(id));
    await this.assertFriends(userId, newIds);

    await this.prisma.groupMember.createMany({
      data: newIds.map((id) => ({ groupId, userId: id })),
      skipDuplicates: true,
    });

    const group = await this.prisma.group.findUnique({ where: { id: groupId } });
    const me = await this.nameOf(userId);
    await Promise.all(
      newIds.map((id) =>
        this.notifications.create(
          id, 'GROUP_ADDED', `${me} added you to "${group?.name}"`, `/groups/${groupId}`,
        ),
      ),
    );
    return { added: newIds.length };
  }

  async detail(userId: number, groupId: number) {
    await this.memberIdsOf(userId, groupId);
    const group = await this.prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: true,
        expenses: { include: { shares: true }, orderBy: { spentAt: 'desc' } },
        settlements: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!group) throw new NotFoundException('Group not found');

    const memberIds = group.members.map((m) => m.userId);
    const users = await this.usersById([
      ...memberIds,
      ...group.expenses.flatMap((e) => [e.paidById, e.createdById, ...e.shares.map((s) => s.userId)]),
      ...group.settlements.flatMap((s) => [s.fromUserId, s.toUserId]),
    ]);
    const name = (id: number) => users.get(id)?.name ?? 'Unknown';

    // net balance: positive = is owed money, negative = owes money
    const net = new Map<number, number>(memberIds.map((id) => [id, 0]));
    const add = (id: number, v: number) => net.set(id, (net.get(id) ?? 0) + v);

    for (const e of group.expenses) {
      if (e.status !== SplitStatus.ACTIVE) continue; // disputed entries don't count
      add(e.paidById, e.amount);
      for (const s of e.shares) add(s.userId, -s.amount);
    }
    for (const s of group.settlements) {
      add(s.fromUserId, s.amount);
      add(s.toUserId, -s.amount);
    }

    return {
      id: group.id,
      name: group.name,
      members: memberIds.map((id) => users.get(id)),
      expenses: group.expenses.map((e) => ({
        id: e.id,
        description: e.description,
        amount: e.amount,
        status: e.status,
        spentAt: e.spentAt,
        paidBy: { id: e.paidById, name: name(e.paidById) },
        createdBy: { id: e.createdById, name: name(e.createdById) },
        shares: e.shares.map((s) => ({ userId: s.userId, name: name(s.userId), amount: s.amount })),
      })),
      settlements: group.settlements.map((s) => ({
        id: s.id,
        amount: s.amount,
        createdAt: s.createdAt,
        from: { id: s.fromUserId, name: name(s.fromUserId) },
        to: { id: s.toUserId, name: name(s.toUserId) },
      })),
      balances: [...net].map(([id, amount]) => ({ userId: id, name: name(id), amount })),
      suggestedSettlements: this.suggest(net).map((t) => ({
        ...t,
        fromName: name(t.fromUserId),
        toName: name(t.toUserId),
      })),
    };
  }

  // ---------- shared expenses ----------

  async addExpense(userId: number, groupId: number, dto: CreateSharedExpenseDto) {
    const memberIds = await this.memberIdsOf(userId, groupId);
    const paidById = dto.paidById ?? userId;
    const participantIds = unique(dto.participantIds);

    if (!memberIds.includes(paidById)) {
      throw new BadRequestException('The payer must be a group member');
    }
    if (participantIds.some((id) => !memberIds.includes(id))) {
      throw new BadRequestException('Everyone in the split must be a group member');
    }

    const shares = splitEqually(dto.amount, participantIds);
    const expense = await this.prisma.sharedExpense.create({
      data: {
        groupId,
        paidById,
        createdById: userId,
        description: dto.description,
        amount: dto.amount,
        spentAt: dto.spentAt ? new Date(dto.spentAt) : undefined,
        shares: { create: shares },
      },
      include: { shares: true },
    });

    const me = await this.nameOf(userId);
    await Promise.all(
      shares
        .filter((s) => s.userId !== userId)
        .map((s) =>
          this.notifications.create(
            s.userId,
            'SHARED_EXPENSE',
            `${me} added "${dto.description}" (${peso(dto.amount)}). Your share: ${peso(s.amount)}`,
            `/groups/${groupId}`,
          ),
        ),
    );
    return expense;
  }

  async dispute(userId: number, groupId: number, expenseId: number) {
    await this.memberIdsOf(userId, groupId);
    const expense = await this.prisma.sharedExpense.findFirst({
      where: { id: expenseId, groupId },
      include: { shares: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');

    const involved =
      expense.paidById === userId ||
      expense.createdById === userId ||
      expense.shares.some((s) => s.userId === userId);
    if (!involved) throw new ForbiddenException('You are not part of this expense');
    if (expense.status === SplitStatus.DISPUTED) {
      throw new BadRequestException('Already disputed');
    }

    await this.prisma.sharedExpense.update({
      where: { id: expenseId },
      data: { status: SplitStatus.DISPUTED },
    });

    if (expense.createdById !== userId) {
      const me = await this.nameOf(userId);
      await this.notifications.create(
        expense.createdById,
        'EXPENSE_DISPUTED',
        `${me} disputed "${expense.description}"`,
        `/groups/${groupId}`,
      );
    }
    return { id: expenseId, status: SplitStatus.DISPUTED };
  }

  async resolve(userId: number, groupId: number, expenseId: number) {
    await this.memberIdsOf(userId, groupId);
    const expense = await this.prisma.sharedExpense.findFirst({
      where: { id: expenseId, groupId },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    if (expense.createdById !== userId) {
      throw new ForbiddenException('Only the person who added it can restore it');
    }
    await this.prisma.sharedExpense.update({
      where: { id: expenseId },
      data: { status: SplitStatus.ACTIVE },
    });
    return { id: expenseId, status: SplitStatus.ACTIVE };
  }

  // ---------- settle up ----------

  async settle(userId: number, groupId: number, dto: CreateSettlementDto) {
    const memberIds = await this.memberIdsOf(userId, groupId);
    if (dto.toUserId === userId) throw new BadRequestException("You can't pay yourself");
    if (!memberIds.includes(dto.toUserId)) {
      throw new BadRequestException('Recipient must be a group member');
    }

    const settlement = await this.prisma.settlement.create({
      data: { groupId, fromUserId: userId, toUserId: dto.toUserId, amount: dto.amount },
    });

    const me = await this.nameOf(userId);
    await this.notifications.create(
      dto.toUserId,
      'SETTLEMENT',
      `${me} recorded a payment of ${peso(dto.amount)} to you`,
      `/groups/${groupId}`,
    );
    return settlement;
  }
}