import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FriendshipStatus } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

const publicUser = { id: true, name: true, email: true };

@Injectable()
export class FriendsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async sendRequest(userId: number, email: string) {
    const target = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (!target) throw new NotFoundException('No user found with that email');
    if (target.id === userId) throw new BadRequestException("You can't add yourself");

    const existing = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userId, addresseeId: target.id },
          { requesterId: target.id, addresseeId: userId },
        ],
      },
    });

    if (existing) {
      if (existing.status === FriendshipStatus.ACCEPTED) {
        throw new ConflictException('You are already friends');
      }
      if (existing.status === FriendshipStatus.PENDING) {
        // they already sent me a request, so accept it
        if (existing.addresseeId === userId) return this.respond(userId, existing.id, 'accept');
        throw new ConflictException('Request already sent');
      }
      // previously declined: allow a fresh request
      await this.prisma.friendship.update({
        where: { id: existing.id },
        data: { requesterId: userId, addresseeId: target.id, status: FriendshipStatus.PENDING },
      });
      await this.notifyRequest(userId, target.id);
      return { id: existing.id, status: FriendshipStatus.PENDING };
    }

    const created = await this.prisma.friendship.create({
      data: { requesterId: userId, addresseeId: target.id },
    });
    await this.notifyRequest(userId, target.id);
    return { id: created.id, status: created.status };
  }

  private async notifyRequest(fromId: number, toId: number) {
    const me = await this.prisma.user.findUnique({ where: { id: fromId } });
    await this.notifications.create(
      toId,
      'FRIEND_REQUEST',
      `${me?.name ?? 'Someone'} sent you a friend request`,
      '/friends',
    );
  }

  async list(userId: number) {
    const rows = await this.prisma.friendship.findMany({
      where: {
        OR: [{ requesterId: userId }, { addresseeId: userId }],
        status: { in: [FriendshipStatus.PENDING, FriendshipStatus.ACCEPTED] },
      },
      include: { requester: { select: publicUser }, addressee: { select: publicUser } },
      orderBy: { createdAt: 'desc' },
    });

    const friends = rows
      .filter((r) => r.status === FriendshipStatus.ACCEPTED)
      .map((r) => ({
        friendshipId: r.id,
        user: r.requesterId === userId ? r.addressee : r.requester,
      }));
    const incoming = rows
      .filter((r) => r.status === FriendshipStatus.PENDING && r.addresseeId === userId)
      .map((r) => ({ friendshipId: r.id, user: r.requester, createdAt: r.createdAt }));
    const outgoing = rows
      .filter((r) => r.status === FriendshipStatus.PENDING && r.requesterId === userId)
      .map((r) => ({ friendshipId: r.id, user: r.addressee, createdAt: r.createdAt }));

    return { friends, incoming, outgoing };
  }

  async respond(userId: number, id: number, action: 'accept' | 'decline') {
    const request = await this.prisma.friendship.findUnique({ where: { id } });
    if (!request || request.addresseeId !== userId) {
      throw new NotFoundException('Friend request not found');
    }
    if (request.status !== FriendshipStatus.PENDING) {
      throw new BadRequestException('This request was already answered');
    }

    const status = action === 'accept' ? FriendshipStatus.ACCEPTED : FriendshipStatus.DECLINED;
    await this.prisma.friendship.update({ where: { id }, data: { status } });

    if (action === 'accept') {
      const me = await this.prisma.user.findUnique({ where: { id: userId } });
      await this.notifications.create(
        request.requesterId,
        'FRIEND_ACCEPTED',
        `${me?.name ?? 'Someone'} accepted your friend request`,
        '/friends',
      );
    }
    return { id, status };
  }
}