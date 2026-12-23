export type PublicUser = { id: number; name: string; email: string };

export type FriendsResponse = {
  friends: { friendshipId: number; user: PublicUser }[];
  incoming: { friendshipId: number; user: PublicUser }[];
  outgoing: { friendshipId: number; user: PublicUser }[];
};

export type NotificationItem = {
  id: number;
  type: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
};

export type GroupSummary = { id: number; name: string; members: PublicUser[] };

type Person = { id: number; name: string };

export type GroupDetail = {
  id: number;
  name: string;
  members: PublicUser[];
  expenses: {
    id: number;
    description: string;
    amount: number;
    status: 'ACTIVE' | 'DISPUTED';
    spentAt: string;
    paidBy: Person;
    createdBy: Person;
    shares: { userId: number; name: string; amount: number }[];
  }[];
  settlements: {
    id: number;
    amount: number;
    createdAt: string;
    from: Person;
    to: Person;
  }[];
  balances: { userId: number; name: string; amount: number }[];
  suggestedSettlements: {
    fromUserId: number;
    toUserId: number;
    amount: number;
    fromName: string;
    toName: string;
  }[];
};

export type DebtStatus = 'PENDING_CONFIRMATION' | 'ACTIVE' | 'DISPUTED' | 'SETTLED' | 'CANCELLED';

export type DebtView = {
  id: number;
  amount: number;
  paid: number;
  pending: number;
  outstanding: number;
  status: DebtStatus;
  reason: string | null;
  createdAt: string;
  needsAction: boolean;
  lender: Person;
  borrower: Person;
  createdBy: Person;
};

export type DebtDetail = DebtView & {
  repayments: {
    id: number;
    amount: number;
    status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
    createdAt: string;
    createdBy: Person;
  }[];
  history: {
    id: number;
    action: string;
    details: { reason?: string; amount?: number } | null;
    createdAt: string;
    actor: Person;
  }[];
};

export type DebtSummary = {
  owedToMe: number;
  iOwe: number;
  people: { userId: number; name: string; amount: number }[];
};

export const statusLabel: Record<DebtStatus, string> = {
  PENDING_CONFIRMATION: 'Waiting for confirmation',
  ACTIVE: 'Active',
  DISPUTED: 'Disputed',
  SETTLED: 'Settled',
  CANCELLED: 'Cancelled',
};
