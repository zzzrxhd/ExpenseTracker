'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, peso } from '@/lib/api';

type Category = { id: number; name: string };
type Expense = { id: number; amount: number; note: string | null; spentAt: string; category: Category };
type Summary = { total: number; byCategory: { categoryId: number; category: string; total: number }[] };

export default function Dashboard() {
  const router = useRouter();
  const month = new Date().toISOString().slice(0, 7);
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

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
    } catch {
      localStorage.removeItem('token');
      router.push('/login');
    }
  }, [month, router]);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      router.push('/login');
      return;
    }
    load();
  }, [load, router]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const centavos = Math.round(parseFloat(amount) * 100);
    if (!centavos || centavos < 1) return setError('Enter a valid amount');
    try {
      await api('/expenses', {
        method: 'POST',
        body: JSON.stringify({ categoryId: Number(categoryId), amount: centavos, note: note || undefined }),
      });
      setAmount('');
      setNote('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add expense');
    }
  }

  async function remove(id: number) {
    await api(`/expenses/${id}`, { method: 'DELETE' });
    load();
  }

  function logout() {
    localStorage.removeItem('token');
    router.push('/login');
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';

  return (
    <main className="mx-auto max-w-md space-y-5 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Expense Tracker</h1>
        <button onClick={logout} className="text-sm text-gray-500 underline">Log out</button>
      </header>

      <section className="rounded-2xl bg-emerald-600 p-5 text-white">
        <p className="text-sm opacity-80">Spent this month ({month})</p>
        <p className="text-3xl font-bold">{peso(summary?.total ?? 0)}</p>
        <ul className="mt-3 space-y-1 text-sm">
          {summary?.byCategory.map((c) => (
            <li key={c.categoryId} className="flex justify-between">
              <span>{c.category}</span>
              <span>{peso(c.total)}</span>
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={add} className="space-y-3 rounded-2xl border border-gray-200 p-4">
        <h2 className="font-semibold">Add expense</h2>
        <input className={input} type="number" inputMode="decimal" step="0.01" min="0.01"
          placeholder="Amount (₱)" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        <select className={input} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input className={input} placeholder="Note (optional)" value={note}
          onChange={(e) => setNote(e.target.value)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">Add</button>
      </form>

      <section>
        <h2 className="mb-2 font-semibold">This month</h2>
        <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
          {expenses.length === 0 && <li className="p-4 text-sm text-gray-500">No expenses yet.</li>}
          {expenses.map((x) => (
            <li key={x.id} className="flex items-center justify-between p-3">
              <div>
                <p className="font-medium">{x.category.name}{x.note ? ` · ${x.note}` : ''}</p>
                <p className="text-xs text-gray-500">{new Date(x.spentAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{peso(x.amount)}</span>
                <button onClick={() => remove(x.id)} className="text-sm text-red-600">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
