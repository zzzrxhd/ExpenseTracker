'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';

const tabs = [
  { href: '/', label: 'Expenses' },
  { href: '/groups', label: 'Groups' },
  { href: '/friends', label: 'Friends' },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      router.replace('/login');
      return;
    }
    setReady(true);
    let active = true;

    async function poll() {
      try {
        const { count } = await api<{ count: number }>('/notifications/unread-count');
        if (active) setUnread(count);
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          localStorage.removeItem('token');
          router.replace('/login');
        }
      }
    }

    poll();
    const timer = setInterval(poll, 15000);
    window.addEventListener('notifications-changed', poll);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('notifications-changed', poll);
    };
  }, [router, pathname]);

  function logout() {
    localStorage.removeItem('token');
    router.replace('/login');
  }

  if (!ready) return null;

  return (
    <div className="mx-auto min-h-screen max-w-md pb-24">
      <header className="flex items-center justify-between px-4 py-3">
        <h1 className="text-xl font-bold">Expense Tracker</h1>
        <div className="flex items-center gap-4">
          <Link href="/notifications" className="relative text-xl" aria-label="Notifications">
            🔔
            {unread > 0 && (
              <span className="absolute -right-2 -top-2 rounded-full bg-red-600 px-1.5 text-xs text-white">
                {unread}
              </span>
            )}
          </Link>
          <button onClick={logout} className="text-sm text-gray-500 underline">
            Log out
          </button>
        </div>
      </header>

      <main className="space-y-5 px-4">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-md">
          {tabs.map((t) => {
            const active = t.href === '/' ? pathname === '/' : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`flex-1 py-3 text-center text-sm font-medium ${
                  active ? 'text-emerald-700' : 'text-gray-500'
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
