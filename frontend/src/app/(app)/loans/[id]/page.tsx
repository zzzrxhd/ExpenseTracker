'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, peso } from '@/lib/api';
import { errMsg, getUserId } from '@/lib/auth';
import { statusLabel } from '@/lib/types';
import type { DebtDetail } from '@/lib/types';

export default function LoanPage() {
  const { id } = useParams<{ id: string }>();
  const [me, setMe] = useState<number | null>(null);
  const [debt, setDebt] = useState<DebtDetail | null>(null);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [payAmount, setPayAmount] = useState('');

  const load = useCallback(async () => {
    try {
      setDebt(await api<DebtDetail>(`/debts/${id}`));
    } catch (err) {
      setError(errMsg(err));
    }
  }, [id]);

  useEffect(() => {
    setMe(getUserId());
    load();
  }, [load]);

  async function run(fn: () => Promise<unknown>) {
    setError('');
    try {
      await fn();
      window.dispatchEvent(new Event('notifications-changed'));
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function addPayment(e: React.FormEvent) {
    e.preventDefault();
    const centavos = Math.round(parseFloat(payAmount) * 100);
    if (!centavos || centavos < 1) return setError('Enter a valid amount');
    run(async () => {
      await api(`/debts/${id}/repayments`, { method: 'POST', body: JSON.stringify({ amount: centavos }) });
      setPayAmount('');
    });
  }

  if (!debt) return <p className="text-sm text-gray-500">{error || 'Loading...'}</p>;

  const isCreator = debt.createdBy.id === me;
  const iAmLender = debt.lender.id === me;
  const other = iAmLender ? debt.borrower : debt.lender;
  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';
  const repayStyle = { PENDING: 'text-amber-700', CONFIRMED: 'text-emerald-700', REJECTED: 'text-red-600' };

  return (
    <div className="space-y-5">
      <div>
        <Link href="/loans" className="text-sm text-emerald-700 underline">← Loans</Link>
        <h2 className="text-xl font-bold">
          {iAmLender ? `${other.name} owes you` : `You owe ${other.name}`}
        </h2>
        <p className="text-sm text-gray-500">
          {statusLabel[debt.status]}{debt.reason ? ` · ${debt.reason}` : ''}
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="rounded-2xl border border-gray-200 p-4">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Original amount</span>
          <span className="font-semibold">{peso(debt.amount)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Paid (confirmed)</span>
          <span className="font-semibold">{peso(debt.paid)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Still owed</span>
          <span className="font-bold">{peso(debt.outstanding)}</span>
        </div>
      </section>

      {debt.status === 'PENDING_CONFIRMATION' && !isCreator && (
        <section className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm">
            {debt.createdBy.name} says {iAmLender ? `you lent them` : `they lent you`} {peso(debt.amount)}.
            Is that right?
          </p>
          <button onClick={() => run(() => api(`/debts/${id}/confirm`, { method: 'POST' }))}
            className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">
            Yes, confirm
          </button>
          <input className={input} placeholder="Reason for disputing (optional)" value={reason}
            onChange={(e) => setReason(e.target.value)} />
          <button
            onClick={() => run(() => api(`/debts/${id}/dispute`, {
              method: 'POST',
              body: JSON.stringify({ reason: reason || undefined }),
            }))}
            className="w-full rounded-lg border border-red-600 py-2 font-medium text-red-600">
            No, dispute
          </button>
        </section>
      )}

      {debt.status === 'PENDING_CONFIRMATION' && isCreator && (
        <p className="rounded-2xl bg-gray-100 p-4 text-sm text-gray-700">
          Waiting for {other.name} to confirm. It doesn&apos;t count until they do.
        </p>
      )}

      {(debt.status === 'PENDING_CONFIRMATION' || debt.status === 'DISPUTED') && isCreator && (
        <button onClick={() => run(() => api(`/debts/${id}/cancel`, { method: 'POST' }))}
          className="text-sm text-red-600 underline">
          Cancel this loan
        </button>
      )}

      {debt.status === 'ACTIVE' && (
        <form onSubmit={addPayment} className="space-y-3 rounded-2xl border border-gray-200 p-4">
          <h3 className="font-semibold">Record a payment</h3>
          <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
            placeholder="Amount (₱)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
          <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">
            Add payment
          </button>
          <p className="text-xs text-gray-500">{other.name} has to confirm it.</p>
        </form>
      )}

      {debt.repayments.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold">Payments</h3>
          <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
            {debt.repayments.map((r) => (
              <li key={r.id} className="space-y-1 p-3 text-sm">
                <div className="flex justify-between">
                  <span>
                    {peso(r.amount)} · {r.createdBy.id === me ? 'you' : r.createdBy.name}
                  </span>
                  <span className={`font-medium ${repayStyle[r.status]}`}>{r.status.toLowerCase()}</span>
                </div>
                <p className="text-xs text-gray-500">{new Date(r.createdAt).toLocaleString()}</p>
                {r.status === 'PENDING' && r.createdBy.id !== me && (
                  <div className="flex gap-4">
                    <button onClick={() => run(() => api(`/debts/${id}/repayments/${r.id}/confirm`, { method: 'POST' }))}
                      className="font-medium text-emerald-700">
                      Confirm
                    </button>
                    <button onClick={() => run(() => api(`/debts/${id}/repayments/${r.id}/reject`, { method: 'POST' }))}
                      className="text-red-600">
                      Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 font-semibold">History</h3>
        <ul className="space-y-2 text-sm">
          {debt.history.map((h) => (
            <li key={h.id} className="rounded-lg bg-gray-50 p-2">
              <span className="font-medium">{h.actor.id === me ? 'You' : h.actor.name}</span>{' '}
              {h.action.toLowerCase().replace(/_/g, ' ')}
              {h.details?.amount ? ` (${peso(h.details.amount)})` : ''}
              {h.details?.reason ? `: "${h.details.reason}"` : ''}
              <span className="block text-xs text-gray-500">{new Date(h.createdAt).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
