'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Users, Wallet, HandCoins, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';

const features = [
  { icon: Wallet, text: 'Log daily expenses in seconds' },
  { icon: Users, text: 'Split bills with friends and groups' },
  { icon: HandCoins, text: 'Track loans, confirmed by both sides' },
  { icon: ShieldCheck, text: 'Every change recorded in an audit trail' },
];

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = mode === 'register' ? { name, email, password } : { email, password };
      const { accessToken } = await api<{ accessToken: string }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      localStorage.setItem('token', accessToken);
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base';

  return (
    <div className="min-h-screen md:grid md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-emerald-600 p-12 text-white md:flex">
        <div className="flex items-center gap-2 text-lg font-bold">
          <Wallet size={24} /> Expense Tracker
        </div>
        <div>
          <h2 className="text-4xl font-bold leading-tight">
            Track what you spend.
            <br />
            Split what you share.
          </h2>
          <ul className="mt-8 space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-emerald-50">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/15">
                  <Icon size={18} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-emerald-100">Built with Next.js, NestJS and PostgreSQL</p>
      </div>

      <main className="flex min-h-screen items-center justify-center p-6 md:min-h-0">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2 font-bold text-emerald-700 md:hidden">
            <Wallet size={22} /> Expense Tracker
          </div>
          <h1 className="text-2xl font-bold">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mb-6 mt-1 text-sm text-gray-500">
            {mode === 'login' ? 'Log in to see your expenses.' : 'It only takes a moment.'}
          </p>

          <form onSubmit={submit} className="space-y-3">
            {mode === 'register' && (
              <input className={input} placeholder="Name" value={name}
                onChange={(e) => setName(e.target.value)} required />
            )}
            <input className={input} type="email" placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
            <input className={input} type="password" placeholder="Password (min 8 characters)"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={loading}
              className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white disabled:opacity-50">
              {loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Sign up'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-gray-600">
            {mode === 'login' ? (
              <>No account? <Link href="/register" className="font-medium text-emerald-700 underline">Sign up</Link></>
            ) : (
              <>Already have one? <Link href="/login" className="font-medium text-emerald-700 underline">Log in</Link></>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
