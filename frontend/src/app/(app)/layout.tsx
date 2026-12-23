'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, HandCoins, LogOut, UserPlus, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import type { PublicUser } from '@/lib/types';
import Avatar from '@/components/Avatar';
import { FeedbackProvider } from '@/components/Feedback';

const nav = [
  { href: '/', label: 'Expenses', icon: Wallet },
  { href: '/groups', label: 'Groups', icon: Users },
  { href: '/loans', label: 'Loans', icon: HandCoins },
  { href: '/friends', label: 'Friends', icon: UserPlus },
];

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname.startsWith(href);

function titleFor(pathname: string) {
  if (pathname.startsWith('/notifications')) return 'Notifications';
  return nav.find((n) => isActive(pathname, n.href))?.label ?? 'Expense Tracker';
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<PublicUser | null>(null);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      router.replace('/login');
      return;
    }
    setReady(true);
    api<PublicUser>('/auth/me').then(setMe).catch(() => {});
  }, [router]);

  useEffect(() => {
    if (!ready) return;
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
  }, [ready, router, pathname]);

  function logout() {
    localStorage.removeItem('token');
    router.replace('/login');
  }

  if (!ready) return null;

  return (
    <FeedbackProvider>
      <div className="min-h-screen bg-white md:grid md:grid-cols-[240px_1fr]">
        {/* desktop sidebar */}
        <aside className="hidden border-r border-gray-200 bg-gray-50 p-4 md:sticky md:top-0 md:flex md:h-screen md:flex-col">
          <div className="mb-8 flex items-center gap-2 px-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-white">
              <Wallet size={20} />
            </span>
            <span className="text-lg font-bold">Expense Tracker</span>
          </div>

          <nav className="space-y-1">
            {nav.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(pathname, href)
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon size={18} />
                {label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto space-y-2">
            {me && (
              <div className="flex items-center gap-3 rounded-lg px-2 py-2">
                <Avatar name={me.name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{me.name}</p>
                  <p className="truncate text-xs text-gray-500">{me.email}</p>
                </div>
              </div>
            )}
            <button
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              <LogOut size={18} />
              Log out
            </button>
          </div>
        </aside>

        <div className="min-w-0 pb-24 md:pb-10">
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white/90 px-4 py-3 backdrop-blur md:px-8">
            <h1 className="text-xl font-bold">{titleFor(pathname)}</h1>
            <div className="flex items-center gap-4">
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative rounded-full p-2 text-gray-600 hover:bg-gray-100"
              >
                <Bell size={20} />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs font-medium text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              {me && (
                <span className="md:hidden">
                  <Avatar name={me.name} size={32} />
                </span>
              )}
              <button onClick={logout} aria-label="Log out" className="text-gray-600 md:hidden">
                <LogOut size={20} />
              </button>
            </div>
          </header>

          <main className={`mx-auto w-full space-y-5 px-4 py-6 md:px-8 ${pathname.startsWith('/groups/') ? 'max-w-5xl' : 'max-w-3xl'}`}>{children}</main>
        </div>

        {/* mobile bottom tabs */}
        <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-gray-200 bg-white md:hidden">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${
                isActive(pathname, href) ? 'text-emerald-700' : 'text-gray-500'
              }`}
            >
              <Icon size={20} />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </FeedbackProvider>
  );
}
