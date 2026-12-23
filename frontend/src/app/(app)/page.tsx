'use client';
import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, peso } from '@/lib/api';
import { errMsg } from '@/lib/auth';
import { useFeedback } from '@/components/Feedback';

type Category = { id: number; name: string };
type Expense = { id: number; amount: number; note: string | null; spentAt: string; category: Category };
type Summary = { total: number; byCategory: { categoryId: number; category: string; total: number }[] };

const barColors = [
  'bg-emerald-500', 'bg-sky-500', 'bg-amber-500', 'bg-rose-500',
  'bg-violet-500', 'bg-teal-500', 'bg-gray-400',
];

export default function Dashboard() {
  const { toast, confirm } = useFeedback();
  const now = new Date();
  const month = now.toISOString().slice(0, 7);
  const monthLabel = now.toLocaleString('en-PH', { month: 'long', year: 'numeric' });

  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const [c, e, s] = await Promise.all([
        api<Category[]>('/categories'),
        api<Expense[]>(`/expenses?month=${month}`),
        api<Summary>(`/expenses/summary?month=${month}`),
      ]);
      setCategories(c);
      setExpenses(e);
      setSummary(s);
      setCategoryId((prev) => prev || String(c[0]?.id ?? ''));
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }, [month, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const centavos = Math.round(parseFloat(amount) * 100);
    if (!centavos || centavos < 1) return toast('Enter a valid amount', 'error');
    try {
      await api('/expenses', {
        method: 'POST',
        body: JSON.stringify({ categoryId: Number(categoryId), amount: centavos, note: note || undefined }),
      });
      setAmount('');
      setNote('');
      toast('Expense added');
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  async function remove(x: Expense) {
    const ok = await confirm({
      title: 'Delete this expense?',
      message: `${x.category.name} · ${peso(x.amount)}${x.note ? ` · ${x.note}` : ''}`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/expenses/${x.id}`, { method: 'DELETE' });
      toast('Expense deleted');
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  const total = summary?.total ?? 0;
  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-gray-200 p-5 shadow-sm">
          <div>
            <p className="text-sm text-gray-500">Spent in {monthLabel}</p>
            <p className="text-3xl font-bold text-emerald-700">{peso(total)}</p>
          </div>

          {summary && summary.byCategory.length > 0 ? (
            <ul className="space-y-3">
              {summary.byCategory.map((c, i) => (
                <li key={c.categoryId}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{c.category}</span>
                    <span className="text-gray-600">{peso(c.total)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div
                      className={`h-2 rounded-full ${barColors[i % barColors.length]}`}
                      style={{ width: `${total ? Math.max(4, (c.total / total) * 100) : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">Nothing spent yet this month.</p>
          )}
        </section>

        <form onSubmit={add} className="space-y-3 rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h2 className="font-semibold">Add expense</h2>
          <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
            placeholder="Amount (₱)" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <select className={input} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input className={input} placeholder="Note (optional)" value={note}
            onChange={(e) => setNote(e.target.value)} />
          <button className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white">Add expense</button>
        </form>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">This month</h2>
        <ul className="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 shadow-sm">
          {expenses.length === 0 && (
            <li className="p-5 text-sm text-gray-500">No expenses yet. Add your first one above.</li>
          )}
          {expenses.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 p-4 hover:bg-gray-50">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <span className="mr-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    {x.category.name}
                  </span>
                  {x.note ?? ''}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">{new Date(x.spentAt).toLocaleDateString()}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-semibold">{peso(x.amount)}</span>
                <button onClick={() => remove(x)} aria-label="Delete expense"
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
