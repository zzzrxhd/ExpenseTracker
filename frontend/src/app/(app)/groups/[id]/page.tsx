'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, ChevronDown, HandCoins, Plus } from 'lucide-react';
import { api, peso } from '@/lib/api';
import { errMsg, getUserId } from '@/lib/auth';
import type { FriendsResponse, GroupDetail } from '@/lib/types';
import Avatar, { AvatarStack } from '@/components/Avatar';
import Modal from '@/components/Modal';
import { useFeedback } from '@/components/Feedback';

type ModalKind = 'expense' | 'payment' | 'member';
type Expense = GroupDetail['expenses'][number];

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const { toast, confirm } = useFeedback();
  const [me, setMe] = useState<number | null>(null);
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [friends, setFriends] = useState<FriendsResponse['friends']>([]);
  const [loadError, setLoadError] = useState('');
  const [modal, setModal] = useState<ModalKind | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [paidById, setPaidById] = useState('');
  const [participants, setParticipants] = useState<number[]>([]);

  const [payTo, setPayTo] = useState('');
  const [payAmount, setPayAmount] = useState('');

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
      setLoadError(errMsg(err));
    }
  }, [id]);

  useEffect(() => {
    setMe(getUserId());
    load();
  }, [load]);

  async function run(fn: () => Promise<unknown>, success?: string) {
    try {
      await fn();
      if (success) toast(success);
      await load();
      return true;
    } catch (err) {
      toast(errMsg(err), 'error');
      return false;
    }
  }

  function toggle(uid: number) {
    setParticipants((p) => (p.includes(uid) ? p.filter((x) => x !== uid) : [...p, uid]));
  }

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const centavos = Math.round(parseFloat(amount) * 100);
    if (!centavos || centavos < 1) return toast('Enter a valid amount', 'error');
    if (participants.length === 0) return toast('Pick at least one person to split with', 'error');
    const ok = await run(
      () =>
        api(`/groups/${id}/expenses`, {
          method: 'POST',
          body: JSON.stringify({
            description: desc,
            amount: centavos,
            paidById: Number(paidById),
            participantIds: participants,
          }),
        }),
      'Expense added',
    );
    if (ok) {
      setDesc('');
      setAmount('');
      setModal(null);
    }
  }

  function openPayment() {
    setPayTo('');
    setPayAmount('');
    setModal('payment');
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    const centavos = Math.round(parseFloat(payAmount) * 100);
    if (!payTo || !centavos || centavos < 1) return toast('Pick a person and enter an amount', 'error');
    const ok = await run(
      () =>
        api(`/groups/${id}/settlements`, {
          method: 'POST',
          body: JSON.stringify({ toUserId: Number(payTo), amount: centavos }),
        }),
      'Payment recorded',
    );
    if (ok) setModal(null);
  }

  async function markPaid(toUserId: number, toName: string, centavos: number) {
    const yes = await confirm({
      title: 'Record this payment?',
      message: `You paid ${toName} ${peso(centavos)}.`,
      confirmLabel: 'Yes, record it',
    });
    if (!yes) return;
    run(
      () =>
        api(`/groups/${id}/settlements`, {
          method: 'POST',
          body: JSON.stringify({ toUserId, amount: centavos }),
        }),
      'Payment recorded',
    );
  }

  async function dispute(x: Expense) {
    const yes = await confirm({
      title: 'Dispute this expense?',
      message: `"${x.description}" will stop counting toward balances until ${x.createdBy.name} restores it.`,
      confirmLabel: 'Dispute',
      danger: true,
    });
    if (yes) run(() => api(`/groups/${id}/expenses/${x.id}/dispute`, { method: 'POST' }), 'Expense disputed');
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMember) return toast('Choose a friend', 'error');
    const ok = await run(
      () =>
        api(`/groups/${id}/members`, {
          method: 'POST',
          body: JSON.stringify({ userIds: [Number(newMember)] }),
        }),
      'Member added',
    );
    if (ok) {
      setNewMember('');
      setModal(null);
    }
  }

  if (!group) {
    return loadError ? (
      <div className="space-y-2">
        <p className="text-sm text-red-600">{loadError}</p>
        <Link href="/groups" className="text-sm text-emerald-700 underline">Back to groups</Link>
      </div>
    ) : (
      <div className="space-y-4">
        <div className="h-8 w-1/2 animate-pulse rounded bg-gray-100" />
        <div className="h-24 animate-pulse rounded-2xl bg-gray-100" />
        <div className="h-40 animate-pulse rounded-2xl bg-gray-100" />
      </div>
    );
  }

  const who = (uid: number, name: string) => (uid === me ? 'You' : name);
  const memberIds = group.members.map((m) => m.id);
  const addable = friends.filter((f) => !memberIds.includes(f.user.id));
  const myNet = group.balances.find((b) => b.userId === me)?.amount ?? 0;
  const total = Math.round(parseFloat(amount) * 100) || 0;
  const each = participants.length ? Math.floor(total / participants.length) : 0;
  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';

  const months = group.expenses.reduce<{ label: string; items: Expense[] }[]>((acc, x) => {
    const label = new Date(x.spentAt).toLocaleString('en-PH', { month: 'long', year: 'numeric' });
    const last = acc[acc.length - 1];
    if (last && last.label === label) last.items.push(x);
    else acc.push({ label, items: [x] });
    return acc;
  }, []);

  function myStatus(x: Expense) {
    const myShare = x.shares.find((s) => s.userId === me)?.amount ?? 0;
    if (x.paidBy.id === me) {
      const lent = x.amount - myShare;
      return lent > 0
        ? { label: 'you lent', value: lent, color: 'text-emerald-700' }
        : { label: 'you paid', value: x.amount, color: 'text-gray-500' };
    }
    if (myShare > 0) return { label: 'you owe', value: myShare, color: 'text-red-600' };
    return { label: 'not involved', value: null, color: 'text-gray-400' };
  }

  const banner = (
    <section
      className={`rounded-2xl p-5 ${myNet > 0 ? 'bg-emerald-50' : myNet < 0 ? 'bg-red-50' : 'bg-gray-50'}`}
    >
      <p className="text-sm text-gray-600">
        {myNet > 0 ? 'You are owed' : myNet < 0 ? 'You owe' : 'You are all settled up'}
      </p>
      {myNet !== 0 && (
        <p className={`text-3xl font-bold ${myNet > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
          {peso(Math.abs(myNet))}
        </p>
      )}
    </section>
  );

  return (
    <div className="space-y-5">
      <div>
        <Link href="/groups" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft size={16} /> Groups
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{group.name}</h2>
            <div className="mt-1 flex items-center gap-2">
              <AvatarStack names={group.members.map((m) => m.name)} />
              <span className="text-sm text-gray-500">{group.members.length} members</span>
              {addable.length > 0 && (
                <button onClick={() => setModal('member')} className="text-sm text-emerald-700 underline">
                  Add member
                </button>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setModal('expense')}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
            >
              <Plus size={16} /> Add expense
            </button>
            <button
              onClick={openPayment}
              className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium"
            >
              <HandCoins size={16} /> Settle up
            </button>
          </div>
        </div>
      </div>

      <div className="lg:hidden">{banner}</div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        {/* expenses */}
        <div className="space-y-6">
          {months.length === 0 && (
            <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center">
              <p className="font-semibold">No expenses yet</p>
              <p className="mt-1 text-sm text-gray-500">
                Tap <span className="font-medium">Add expense</span> to record the first one.
              </p>
            </div>
          )}

          {months.map((m) => (
            <section key={m.label}>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">{m.label}</h3>
              <ul className="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 shadow-sm">
                {m.items.map((x) => {
                  const s = myStatus(x);
                  const disputed = x.status === 'DISPUTED';
                  const d = new Date(x.spentAt);
                  const expanded = openId === x.id;
                  return (
                    <li key={x.id} className={disputed ? 'bg-amber-50' : ''}>
                      <button
                        onClick={() => setOpenId(expanded ? null : x.id)}
                        className="flex w-full items-center gap-4 p-4 text-left hover:bg-gray-50"
                      >
                        <div className="w-10 shrink-0 text-center leading-tight">
                          <p className="text-[10px] font-semibold uppercase text-gray-500">
                            {d.toLocaleString('en-PH', { month: 'short' })}
                          </p>
                          <p className="text-lg font-bold">{d.getDate()}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {x.description}
                            {disputed && (
                              <span className="ml-2 rounded bg-amber-200 px-1.5 py-0.5 text-xs">Disputed</span>
                            )}
                          </p>
                          <p className="text-xs text-gray-500">
                            {who(x.paidBy.id, x.paidBy.name)} paid {peso(x.amount)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs text-gray-500">{s.label}</p>
                          {s.value !== null && <p className={`font-semibold ${s.color}`}>{peso(s.value)}</p>}
                        </div>
                        <ChevronDown
                          size={16}
                          className={`shrink-0 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {expanded && (
                        <div className="space-y-3 border-t border-gray-100 bg-gray-50 px-4 py-3 text-sm">
                          <ul className="space-y-1.5">
                            {x.shares.map((sh) => (
                              <li key={sh.userId} className="flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                  <Avatar name={sh.name} size={22} />
                                  {who(sh.userId, sh.name)}
                                </span>
                                <span className="font-medium">{peso(sh.amount)}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="text-xs text-gray-500">
                            Added by {who(x.createdBy.id, x.createdBy.name)} · {d.toLocaleDateString()}
                          </p>
                          {disputed && (
                            <p className="text-xs text-amber-800">Not counted in balances until restored.</p>
                          )}
                          <div className="flex gap-4">
                            {!disputed && (
                              <button onClick={() => dispute(x)} className="text-amber-700">Dispute</button>
                            )}
                            {disputed && x.createdBy.id === me && (
                              <button
                                onClick={() =>
                                  run(
                                    () => api(`/groups/${id}/expenses/${x.id}/resolve`, { method: 'POST' }),
                                    'Expense restored',
                                  )
                                }
                                className="font-medium text-emerald-700"
                              >
                                Restore
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        {/* side panel */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="hidden lg:block">{banner}</div>

          <section className="rounded-2xl border border-gray-200 p-4 shadow-sm">
            <h3 className="mb-3 font-semibold">Balances</h3>
            <ul className="space-y-3">
              {group.balances.map((b) => (
                <li key={b.userId} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={b.name} size={28} />
                    <span className="truncate font-medium">{who(b.userId, b.name)}</span>
                  </span>
                  <span
                    className={`shrink-0 font-medium ${
                      b.amount > 0 ? 'text-emerald-700' : b.amount < 0 ? 'text-red-600' : 'text-gray-400'
                    }`}
                  >
                    {b.amount > 0 ? `+${peso(b.amount)}` : b.amount < 0 ? `−${peso(-b.amount)}` : 'settled'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {group.suggestedSettlements.length > 0 && (
            <section className="rounded-2xl border border-gray-200 p-4 shadow-sm">
              <h3 className="mb-3 font-semibold">Suggested payments</h3>
              <ul className="space-y-3">
                {group.suggestedSettlements.map((s) => (
                  <li key={`${s.fromUserId}-${s.toUserId}`} className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Avatar name={s.fromName} size={24} />
                      <ArrowRight size={14} className="text-gray-400" />
                      <Avatar name={s.toName} size={24} />
                      <span className="min-w-0 flex-1 truncate">
                        {who(s.fromUserId, s.fromName)} → {who(s.toUserId, s.toName)}
                      </span>
                      <span className="font-semibold">{peso(s.amount)}</span>
                    </div>
                    {s.fromUserId === me && (
                      <button
                        onClick={() => markPaid(s.toUserId, s.toName, s.amount)}
                        className="flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-sm font-medium text-white"
                      >
                        <Check size={14} /> Mark paid
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {group.settlements.length > 0 && (
            <section className="rounded-2xl border border-gray-200 p-4 shadow-sm">
              <h3 className="mb-3 font-semibold">Recent payments</h3>
              <ul className="space-y-2 text-sm">
                {group.settlements.slice(0, 5).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate">
                      {who(s.from.id, s.from.name)} paid {who(s.to.id, s.to.name)}
                      <span className="block text-xs text-gray-500">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium">{peso(s.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      <Modal open={modal === 'expense'} title="Add expense" onClose={() => setModal(null)}>
        <form onSubmit={addExpense} className="space-y-4">
          <input className={input} placeholder="What for? (e.g. Dinner)" value={desc}
            onChange={(e) => setDesc(e.target.value)} required autoFocus />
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

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium text-gray-700">Split equally between</p>
              <button
                type="button"
                onClick={() => setParticipants(participants.length === memberIds.length ? [] : memberIds)}
                className="text-xs text-emerald-700 underline"
              >
                {participants.length === memberIds.length ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {group.members.map((m) => {
                const on = participants.includes(m.id);
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => toggle(m.id)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                      on ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-gray-300 text-gray-600'
                    }`}
                  >
                    <Avatar name={m.name} size={22} />
                    {who(m.id, m.name)}
                    {on && <Check size={14} />}
                  </button>
                );
              })}
            </div>
            {total > 0 && participants.length > 0 && (
              <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                About <span className="font-semibold">{peso(each)}</span> each · {participants.length}{' '}
                {participants.length === 1 ? 'person' : 'people'}
              </p>
            )}
          </div>

          <button className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white">Add expense</button>
        </form>
      </Modal>

      <Modal open={modal === 'payment'} title="Record a payment" onClose={() => setModal(null)}>
        <form onSubmit={submitPayment} className="space-y-4">
          <select className={input} value={payTo} onChange={(e) => setPayTo(e.target.value)}>
            <option value="">Who did you pay?</option>
            {group.members.filter((m) => m.id !== me).map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
            placeholder="Amount (₱)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
          <button className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white">
            Record payment
          </button>
        </form>
      </Modal>

      <Modal open={modal === 'member'} title="Add a member" onClose={() => setModal(null)}>
        <form onSubmit={addMember} className="space-y-4">
          <select className={input} value={newMember} onChange={(e) => setNewMember(e.target.value)}>
            <option value="">Choose a friend</option>
            {addable.map((f) => (
              <option key={f.user.id} value={f.user.id}>{f.user.name}</option>
            ))}
          </select>
          <button className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white">
            Add to group
          </button>
        </form>
      </Modal>
    </div>
  );
}
