import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DebtStatus, FriendshipStatus, Prisma, RepaymentStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDebtDto } from './dto/debt.dto';

type DebtWithRepayments = Prisma.DebtGetPayload<{ include: { repayments: true } }>;

const peso = (centavos: number) => `₱${(centavos / 100).toFixed(2)}`;
const sum = (rows: { amount: number }[]) => rows.reduce((s, r) => s + r.amount, 0);

@Injectable()
export class DebtsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  // ---------- helpers ----------

  private async usersById(ids: number[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }

  private async nameOf(id: number) {
    const u = await this.prisma.user.findUnique({ where: { id } });
    return u?.name ?? 'Someone';
  }

  private log(debtId: number, actorId: number, action: string, details?: Record<string, string | number>) {
    return this.prisma.auditLog.create({ data: { debtId, actorId, action, details } });
  }

  private async getForParty(userId: number, id: number) {
    const debt = await this.prisma.debt.findUnique({
      where: { id },
      include: { repayments: true },
    });
    if (!debt || (debt.lenderId !== userId && debt.borrowerId !== userId)) {
      throw new NotFoundException('Loan not found');
    }
    return debt;
  }

  private otherParty(debt: { lenderId: number; borrowerId: number }, userId: number) {
    return debt.lenderId === userId ? debt.borrowerId : debt.lenderId;
  }

  private async present(debts: DebtWithRepayments[], viewerId: number) {
    const names = await this.usersById(
      debts.flatMap((d) => [d.lenderId, d.borrowerId, d.createdById]),
    );
    const person = (id: number) => ({ id, name: names.get(id) ?? 'Unknown' });

    return debts.map((d) => {
      const paid = sum(d.repayments.filter((r) => r.status === RepaymentStatus.CONFIRMED));
      const pending = sum(d.repayments.filter((r) => r.status === RepaymentStatus.PENDING));
      const needsAction =
        (d.status === DebtStatus.PENDING_CONFIRMATION && d.createdById !== viewerId) ||
        d.repayments.some((r) => r.status === RepaymentStatus.PENDING && r.createdById !== viewerId);

      return {
        id: d.id,
        amount: d.amount,
        reason: d.reason,
        status: d.status,
        createdAt: d.createdAt,
        confirmedAt: d.confirmedAt,
        paid,
        pending,
        outstanding: d.amount - paid,
        needsAction,
        lender: person(d.lenderId),
        borrower: person(d.borrowerId),
        createdBy: person(d.createdById),
      };
    });
  }

  // ---------- create / list / summary / detail ----------

  async create(userId: number, dto: CreateDebtDto) {
    if (dto.friendId === userId) throw new BadRequestException("You can't record a loan with yourself");

    const friendship = await this.prisma.friendship.findFirst({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userId, addresseeId: dto.friendId },
          { requesterId: dto.friendId, addresseeId: userId },
        ],
      },
    });
    if (!friendship) throw new BadRequestException('You can only record loans with friends');

    const lent = dto.direction === 'LENT';
    const debt = await this.prisma.debt.create({
      data: {
        lenderId: lent ? userId : dto.friendId,
        borrowerId: lent ? dto.friendId : userId,
        createdById: userId,
        amount: dto.amount,
        reason: dto.reason,
      },
    });
    await this.log(debt.id, userId, 'CREATED', { amount: dto.amount });

    const me = await this.nameOf(userId);
    await this.notifications.create(
      dto.friendId,
      'DEBT_CONFIRM_REQUEST',
      lent
        ? `${me} says they lent you ${peso(dto.amount)}. Please confirm.`
        : `${me} says they borrowed ${peso(dto.amount)} from you. Please confirm.`,
      `/loans/${debt.id}`,
    );
    return debt;
  }

  async list(userId: number) {
    const debts = await this.prisma.debt.findMany({
      where: { OR: [{ lenderId: userId }, { borrowerId: userId }] },
      include: { repayments: true },
      orderBy: { createdAt: 'desc' },
    });
    return this.present(debts, userId);
  }

  async summary(userId: number) {
    const debts = await this.prisma.debt.findMany({
      where: {
        status: DebtStatus.ACTIVE,
        OR: [{ lenderId: userId }, { borrowerId: userId }],
      },
      include: { repayments: true },
    });

    // positive = they owe me, negative = I owe them
    const net = new Map<number, number>();
    for (const d of debts) {
      const outstanding = d.amount - sum(d.repayments.filter((r) => r.status === RepaymentStatus.CONFIRMED));
      if (outstanding <= 0) continue;
      const other = this.otherParty(d, userId);
      net.set(other, (net.get(other) ?? 0) + (d.lenderId === userId ? outstanding : -outstanding));
    }

    const names = await this.usersById([...net.keys()]);
    const people = [...net]
      .map(([id, amount]) => ({ userId: id, name: names.get(id) ?? 'Unknown', amount }))
      .filter((p) => p.amount !== 0)
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));

    return {
      owedToMe: people.filter((p) => p.amount > 0).reduce((s, p) => s + p.amount, 0),
      iOwe: people.filter((p) => p.amount < 0).reduce((s, p) => s - p.amount, 0),
      people,
    };
  }

  async detail(userId: number, id: number) {
    const debt = await this.getForParty(userId, id);
    const [view] = await this.present([debt], userId);
    const logs = await this.prisma.auditLog.findMany({
      where: { debtId: id },
      orderBy: { createdAt: 'asc' },
    });
    const names = await this.usersById([
      ...debt.repayments.map((r) => r.createdById),
      ...logs.map((l) => l.actorId),
    ]);
    const person = (pid: number) => ({ id: pid, name: names.get(pid) ?? 'Unknown' });

    return {
      ...view,
      repayments: [...debt.repayments]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((r) => ({
          id: r.id,
          amount: r.amount,
          status: r.status,
          createdAt: r.createdAt,
          createdBy: person(r.createdById),
        })),
      history: logs.map((l) => ({
        id: l.id,
        action: l.action,
        details: l.details,
        createdAt: l.createdAt,
        actor: person(l.actorId),
      })),
    };
  }

  // ---------- verification ----------

  async confirm(userId: number, id: number) {
    const debt = await this.getForParty(userId, id);
    if (debt.createdById === userId) {
      throw new ForbiddenException('The other person has to confirm this loan');
    }
    if (debt.status !== DebtStatus.PENDING_CONFIRMATION) {
      throw new BadRequestException('This loan is not waiting for confirmation');
    }

    await this.prisma.debt.update({
      where: { id },
      data: { status: DebtStatus.ACTIVE, confirmedAt: new Date() },
    });
    await this.log(id, userId, 'CONFIRMED');

    const me = await this.nameOf(userId);
    await this.notifications.create(
      debt.createdById,
      'DEBT_CONFIRMED',
      `${me} confirmed the ${peso(debt.amount)} loan`,
      `/loans/${id}`,
    );
    return { id, status: DebtStatus.ACTIVE };
  }

  async dispute(userId: number, id: number, reason?: string) {
    const debt = await this.getForParty(userId, id);
    if (debt.createdById === userId) {
      throw new ForbiddenException('Only the other person can dispute this loan');
    }
    if (debt.status !== DebtStatus.PENDING_CONFIRMATION) {
      throw new BadRequestException('This loan is not waiting for confirmation');
    }

    await this.prisma.debt.update({ where: { id }, data: { status: DebtStatus.DISPUTED } });
    await this.log(id, userId, 'DISPUTED', reason ? { reason } : undefined);

    const me = await this.nameOf(userId);
    await this.notifications.create(
      debt.createdById,
      'DEBT_DISPUTED',
      `${me} disputed the ${peso(debt.amount)} loan${reason ? `: "${reason}"` : ''}`,
      `/loans/${id}`,
    );
    return { id, status: DebtStatus.DISPUTED };
  }

  async cancel(userId: number, id: number) {
    const debt = await this.getForParty(userId, id);
    if (debt.createdById !== userId) {
      throw new ForbiddenException('Only the person who created the loan can cancel it');
    }
    if (debt.status !== DebtStatus.PENDING_CONFIRMATION && debt.status !== DebtStatus.DISPUTED) {
      throw new BadRequestException('Only unconfirmed or disputed loans can be cancelled');
    }

    await this.prisma.debt.update({ where: { id }, data: { status: DebtStatus.CANCELLED } });
    await this.log(id, userId, 'CANCELLED');

    const me = await this.nameOf(userId);
    await this.notifications.create(
      this.otherParty(debt, userId),
      'DEBT_CANCELLED',
      `${me} cancelled the ${peso(debt.amount)} loan`,
      `/loans/${id}`,
    );
    return { id, status: DebtStatus.CANCELLED };
  }

  // ---------- repayments ----------

  async addRepayment(userId: number, id: number, amount: number) {
    const debt = await this.getForParty(userId, id);
    if (debt.status !== DebtStatus.ACTIVE) {
      throw new BadRequestException('Repayments can only be added to confirmed loans');
    }

    const remaining =
      debt.amount -
      sum(debt.repayments.filter((r) => r.status !== RepaymentStatus.REJECTED));
    if (amount > remaining) {
      throw new BadRequestException(`That is more than what is left (${peso(remaining)})`);
    }

    const repayment = await this.prisma.repayment.create({
      data: { debtId: id, amount, createdById: userId },
    });
    await this.log(id, userId, 'REPAYMENT_ADDED', { amount });

    const me = await this.nameOf(userId);
    await this.notifications.create(
      this.otherParty(debt, userId),
      'REPAYMENT_REQUEST',
      `${me} recorded a payment of ${peso(amount)}. Please confirm.`,
      `/loans/${id}`,
    );
    return repayment;
  }

  async respondRepayment(
    userId: number,
    debtId: number,
    repaymentId: number,
    action: 'confirm' | 'reject',
  ) {
    const debt = await this.getForParty(userId, debtId);
    const repayment = debt.repayments.find((r) => r.id === repaymentId);
    if (!repayment) throw new NotFoundException('Payment not found');
    if (repayment.createdById === userId) {
      throw new ForbiddenException('The other person has to answer this payment');
    }
    if (repayment.status !== RepaymentStatus.PENDING) {
      throw new BadRequestException('This payment was already answered');
    }

    const status = action === 'confirm' ? RepaymentStatus.CONFIRMED : RepaymentStatus.REJECTED;
    let settled = false;

    await this.prisma.$transaction(async (tx) => {
      await tx.repayment.update({ where: { id: repaymentId }, data: { status } });
      if (action === 'confirm') {
        const agg = await tx.repayment.aggregate({
          where: { debtId, status: RepaymentStatus.CONFIRMED },
          _sum: { amount: true },
        });
        if ((agg._sum.amount ?? 0) >= debt.amount) {
          await tx.debt.update({ where: { id: debtId }, data: { status: DebtStatus.SETTLED } });
          settled = true;
        }
      }
    });

    await this.log(
      debtId,
      userId,
      action === 'confirm' ? 'REPAYMENT_CONFIRMED' : 'REPAYMENT_REJECTED',
      { amount: repayment.amount },
    );

    const me = await this.nameOf(userId);
    await this.notifications.create(
      repayment.createdById,
      action === 'confirm' ? 'REPAYMENT_CONFIRMED' : 'REPAYMENT_REJECTED',
      action === 'confirm'
        ? `${me} confirmed your ${peso(repayment.amount)} payment${settled ? '. The loan is fully paid!' : ''}`
        : `${me} rejected your ${peso(repayment.amount)} payment`,
      `/loans/${debtId}`,
    );
    return { id: repaymentId, status, loanSettled: settled };
  }
}