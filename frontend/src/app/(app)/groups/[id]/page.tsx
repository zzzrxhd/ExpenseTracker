'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, peso } from '@/lib/api';
import { errMsg, getUserId } from '@/lib/auth';
import type { FriendsResponse, GroupDetail } from '@/lib/types';

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const [me, setMe] = useState<number | null>(null);
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [friends, setFriends] = useState<FriendsResponse['friends']>([]);
  const [error, setError] = useState('');

  // add-expense form
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [paidById, setPaidById] = useState('');
  const [participants, setParticipants] = useState<number[]>([]);

  // settle-up form
  const [payTo, setPayTo] = useState('');
  const [payAmount, setPayAmount] = useState('');

  // add-member form
  const [newMember, setNewMember] = useState('');

  const load = useCallback(async () => {
    try {
      const [g, f] = await Promise.all([
        api<GroupDetail>(`/groups/${id}`),
        api<FriendsResponse>('/friends'),
      ]);
      setGroup(g);
      setFriends(f.friends);
      setParticipants((prev) => (prev.length ? prev : g.members.map((m) => m.id)));
      setPaidById((prev) => prev || String(getUserId() ?? g.members[0]?.id ?? ''));
    } catch (err) {
      setError(errMsg(err));
    }
  }, [id]);

  useEffect(() => {
    setMe(getUserId());
    load();
  }, [load]);

  function toggle(uid: number) {
    setParticipants((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : [...p, uid]));
  }

  async function run(fn: () => Promise<unknown>) {
    setError('');
    try {
      await fn();
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const centavos = Math.round(parseFloat(amount) * 100);
    if (!centavos || centavos < 1) return setError('Enter a valid amount');
    if (participants.length === 0) return setError('Pick at least one person to split with');
    run(async () => {
      await api(`/groups/${id}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          description: desc,
          amount: centavos,
          paidById: Number(paidById),
          participantIds: participants,
        }),
      });
      setDesc('');
      setAmount('');
    });
  }

  function pay(toUserId: number, centavos: number) {
    run(() =>
      api(`/groups/${id}/settlements`, {
        method: 'POST',
        body: JSON.stringify({ toUserId, amount: centavos }),
      }),
    );
  }

  function manualPay(e: React.FormEvent) {
    e.preventDefault();
    const centavos = Math.round(parseFloat(payAmount) * 100);
    if (!payTo || !centavos || centavos < 1) return setError('Pick a person and enter an amount');
    pay(Number(payTo), centavos);
    setPayAmount('');
  }

  function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMember) return;
    run(async () => {
      await api(`/groups/${id}/members`, {
        method: 'POST',
        body: JSON.stringify({ userIds: [Number(newMember)] }),
      });
      setNewMember('');
    });
  }

  if (!group) {
    return <p className="text-sm text-gray-500">{error || 'Loading...'}</p>;
  }

  const memberIds = group.members.map((m) => m.id);
  const addable = friends.filter((f) => !memberIds.includes(f.user.id));
  const total = Math.round(parseFloat(amount) * 100) || 0;
  const each = participants.length ? Math.floor(total / participants.length) : 0;
  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';
  const who = (uid: number, name: string) => (uid === me ? 'You' : name);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/groups" className="text-sm text-emerald-700 underline">← Groups</Link>
        <h2 className="text-xl font-bold">{group.name}</h2>
        <p className="text-sm text-gray-500">{group.members.map((m) => m.name).join(', ')}</p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="rounded-2xl border border-gray-200 p-4">
        <h3 className="mb-2 font-semibold">Balances</h3>
        <ul className="space-y-1 text-sm">
          {group.balances.map((b) => (
            <li key={b.userId} className="flex justify-between">
              <span>{who(b.userId, b.name)}</span>
              <span
                className={
                  b.amount > 0 ? 'font-medium text-emerald-700' : b.amount < 0 ? 'font-medium text-red-600' : 'text-gray-500'
                }
              >
                {b.amount > 0 ? `gets back ${peso(b.amount)}` : b.amount < 0 ? `owes ${peso(-b.amount)}` : 'settled up'}
              </span>
            </li>
          ))}
        </ul>

        {group.suggestedSettlements.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-gray-200 pt-3">
            <p className="text-sm font-medium">To settle up</p>
            {group.suggestedSettlements.map((s) => (
              <div key={`${s.fromUserId}-${s.toUserId}`} className="flex items-center justify-between text-sm">
                <span>
                  {who(s.fromUserId, s.fromName)} pay {who(s.toUserId, s.toName)} {peso(s.amount)}
                </span>
                {s.fromUserId === me && (
                  <button onClick={() => pay(s.toUserId, s.amount)}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-white">
                    Mark paid
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={addExpense} className="space-y-3 rounded-2xl border border-gray-200 p-4">
        <h3 className="font-semibold">Add shared expense</h3>
        <input className={input} placeholder="What for? (e.g. Dinner)" value={desc}
          onChange={(e) => setDesc(e.target.value)} required />
        <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
          placeholder="Total amount (₱)" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        <label className="block text-sm text-gray-600">
          Paid by
          <select className={`${input} mt-1`} value={paidById} onChange={(e) => setPaidById(e.target.value)}>
            {group.members.map((m) => (
              <option key={m.id} value={m.id}>{who(m.id, m.name)}</option>
            ))}
          </select>
        </label>
        <div className="space-y-1">
          <p className="text-sm text-gray-600">Split between:</p>
          {group.members.map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={participants.includes(m.id)} onChange={() => toggle(m.id)} />
              {who(m.id, m.name)}
            </label>
          ))}
        </div>
        {total > 0 && participants.length > 0 && (
          <p className="text-sm text-gray-600">
            About {peso(each)} each ({participants.length} {participants.length === 1 ? 'person' : 'people'})
          </p>
        )}
        <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">Add expense</button>
      </form>

      <section>
        <h3 className="mb-2 font-semibold">Expenses</h3>
        <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
          {group.expenses.length === 0 && <li className="p-4 text-sm text-gray-500">No expenses yet.</li>}
          {group.expenses.map((x) => (
            <li key={x.id} className={`space-y-1 p-3 ${x.status === 'DISPUTED' ? 'bg-amber-50' : ''}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium">
                    {x.description}
                    {x.status === 'DISPUTED' && (
                      <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-xs">Disputed</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500">
                    Paid by {who(x.paidBy.id, x.paidBy.name)} · {new Date(x.spentAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="font-semibold">{peso(x.amount)}</span>
              </div>
              <p className="text-xs text-gray-500">
                {x.shares.map((s) => `${who(s.userId, s.name)} ${peso(s.amount)}`).join(' · ')}
              </p>
              <div className="flex gap-3 text-sm">
                {x.status === 'ACTIVE' && (
                  <button onClick={() => run(() => api(`/groups/${id}/expenses/${x.id}/dispute`, { method: 'POST' }))}
                    className="text-amber-700">
                    Dispute
                  </button>
                )}
                {x.status === 'DISPUTED' && x.createdBy.id === me && (
                  <button onClick={() => run(() => api(`/groups/${id}/expenses/${x.id}/resolve`, { method: 'POST' }))}
                    className="text-emerald-700">
                    Restore
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={manualPay} className="space-y-3 rounded-2xl border border-gray-200 p-4">
        <h3 className="font-semibold">Record a payment</h3>
        <select className={input} value={payTo} onChange={(e) => setPayTo(e.target.value)}>
          <option value="">Who did you pay?</option>
          {group.members.filter((m) => m.id !== me).map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
          placeholder="Amount (₱)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
        <button className="w-full rounded-lg border border-emerald-600 py-2 font-medium text-emerald-700">
          Record payment
        </button>
      </form>

      {group.settlements.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Payments</h3>
          <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200 text-sm">
            {group.settlements.map((s) => (
              <li key={s.id} className="flex justify-between p-3">
                <span>{who(s.from.id, s.from.name)} paid {who(s.to.id, s.to.name)}</span>
                <span className="font-medium">{peso(s.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {addable.length > 0 && (
        <form onSubmit={addMember} className="space-y-3 rounded-2xl border border-gray-200 p-4">
          <h3 className="font-semibold">Add a member</h3>
          <select className={input} value={newMember} onChange={(e) => setNewMember(e.target.value)}>
            <option value="">Choose a friend</option>
            {addable.map((f) => (
              <option key={f.user.id} value={f.user.id}>{f.user.name}</option>
            ))}
          </select>
          <button className="w-full rounded-lg border border-emerald-600 py-2 font-medium text-emerald-700">
            Add to group
          </button>
        </form>
      )}
    </div>
  );
}
