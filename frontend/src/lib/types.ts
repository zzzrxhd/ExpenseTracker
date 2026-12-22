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
