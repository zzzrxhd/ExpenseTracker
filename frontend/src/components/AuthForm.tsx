'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';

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

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center p-6">
      <h1 className="mb-6 text-2xl font-bold">
        {mode === 'login' ? 'Welcome back' : 'Create your account'}
      </h1>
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
          className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white disabled:opacity-50">
          {loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-gray-600">
        {mode === 'login' ? (
          <>No account? <Link href="/register" className="text-emerald-700 underline">Sign up</Link></>
        ) : (
          <>Already have one? <Link href="/login" className="text-emerald-700 underline">Log in</Link></>
        )}
      </p>
    </main>
  );
}
