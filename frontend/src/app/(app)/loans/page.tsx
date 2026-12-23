'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, peso } from '@/lib/api';
import { errMsg, getUserId } from '@/lib/auth';
import { statusLabel } from '@/lib/types';
import type { DebtSummary, DebtView, FriendsResponse } from '@/lib/types';

export default function LoansPage() {
  const [me, setMe] = useState<number | null>(null);
  const [summary, setSummary] = useState<DebtSummary | null>(null);
  const [debts, setDebts] = useState<DebtView[]>([]);
  const [friends, setFriends] = useState<FriendsResponse['friends']>([]);
  const [error, setError] = useState('');

  const [friendId, setFriendId] = useState('');
  const [direction, setDirection] = useState<'LENT' | 'BORROWED'>('LENT');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, d, f] = await Promise.all([
        api<DebtSummary>('/debts/summary'),
        api<DebtView[]>('/debts'),
        api<FriendsResponse>('/friends'),
      ]);
      setSummary(s);
      setDebts(d);
      setFriends(f.friends);
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    setMe(getUserId());
    load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const centavos = Math.round(parseFloat(amount) * 100);
    if (!friendId) return setError('Choose a friend');
    if (!centavos || centavos < 1) return setError('Enter a valid amount');
    try {
      await api('/debts', {
        method: 'POST',
        body: JSON.stringify({
          friendId: Number(friendId),
          direction,
          amount: centavos,
          reason: reason || undefined,
        }),
      });
      setAmount('');
      setReason('');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';
  const attention = debts.filter((d) => d.needsAction);

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-emerald-600 p-4 text-white">
          <p className="text-xs opacity-80">Owed to you</p>
          <p className="text-xl font-bold">{peso(summary?.owedToMe ?? 0)}</p>
        </div>
        <div className="rounded-2xl bg-red-600 p-4 text-white">
          <p className="text-xs opacity-80">You owe</p>
          <p className="text-xl font-bold">{peso(summary?.iOwe ?? 0)}</p>
        </div>
      </section>

      {summary && summary.people.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">By person</h2>
          <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
            {summary.people.map((p) => (
              <li key={p.userId} className="flex justify-between p-3 text-sm">
                <span className="font-medium">{p.name}</span>
                <span className={p.amount > 0 ? 'font-medium text-emerald-700' : 'font-medium text-red-600'}>
                  {p.amount > 0 ? `owes you ${peso(p.amount)}` : `you owe ${peso(-p.amount)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {attention.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold text-amber-700">Needs your answer</h2>
          <ul className="divide-y divide-amber-200 rounded-2xl border border-amber-300 bg-amber-50">
            {attention.map((d) => (
              <li key={d.id}>
                <Link href={`/loans/${d.id}`} className="block p-3 text-sm">
                  <span className="font-medium">
                    {d.lender.id === me ? `${d.borrower.name} owes you` : `You owe ${d.lender.name}`}{' '}
                    {peso(d.amount)}
                  </span>
                  <span className="block text-xs text-gray-600">Tap to review</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={create} className="space-y-3 rounded-2xl border border-gray-200 p-4">
        <h2 className="font-semibold">Record a loan</h2>
        <div className="flex gap-2 text-sm">
          {(['LENT', 'BORROWED'] as const).map((d) => (
            <button type="button" key={d} onClick={() => setDirection(d)}
              className={`flex-1 rounded-lg border py-2 ${
                direction === d ? 'border-emerald-600 bg-emerald-50 font-medium text-emerald-700' : 'border-gray-300'
              }`}>
              {d === 'LENT' ? 'I lent money' : 'I borrowed money'}
            </button>
          ))}
        </div>
        <select className={input} value={friendId} onChange={(e) => setFriendId(e.target.value)}>
          <option value="">{direction === 'LENT' ? 'Who did you lend to?' : 'Who did you borrow from?'}</option>
          {friends.map((f) => (
            <option key={f.user.id} value={f.user.id}>{f.user.name}</option>
          ))}
        </select>
        <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
          placeholder="Amount (₱)" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        <input className={input} placeholder="What for? (optional)" value={reason}
          onChange={(e) => setReason(e.target.value)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">
          Send for confirmation
        </button>
        <p className="text-xs text-gray-500">
          Your friend will be notified and has to confirm before it counts.
        </p>
      </form>

      <section>
        <h2 className="mb-2 font-semibold">All loans</h2>
        <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
          {debts.length === 0 && <li className="p-4 text-sm text-gray-500">No loans yet.</li>}
          {debts.map((d) => (
            <li key={d.id}>
              <Link href={`/loans/${d.id}`} className="flex items-center justify-between p-3">
                <div>
                  <p className="font-medium">
                    {d.lender.id === me ? `${d.borrower.name} owes you` : `You owe ${d.lender.name}`}
                  </p>
                  <p className="text-xs text-gray-500">
                    {statusLabel[d.status]}{d.reason ? ` · ${d.reason}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{peso(d.status === 'ACTIVE' ? d.outstanding : d.amount)}</p>
                  {d.status === 'ACTIVE' && d.paid > 0 && (
                    <p className="text-xs text-gray-500">of {peso(d.amount)}</p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
