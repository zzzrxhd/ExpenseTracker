'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { errMsg } from '@/lib/auth';
import type { NotificationItem } from '@/lib/types';

export default function NotificationsPage() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await api<NotificationItem[]>('/notifications'));
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function open(n: NotificationItem) {
    try {
      if (!n.read) {
        await api(`/notifications/${n.id}/read`, { method: 'PATCH' });
        window.dispatchEvent(new Event('notifications-changed'));
      }
      if (n.link) router.push(n.link);
      else load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function readAll() {
    try {
      await api('/notifications/read-all', { method: 'PATCH' });
      window.dispatchEvent(new Event('notifications-changed'));
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Notifications</h2>
        <button onClick={readAll} className="text-sm text-emerald-700 underline">
          Mark all read
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
        {items.length === 0 && <li className="p-4 text-sm text-gray-500">Nothing yet.</li>}
        {items.map((n) => (
          <li key={n.id}>
            <button
              onClick={() => open(n)}
              className={`w-full p-3 text-left ${n.read ? 'text-gray-500' : 'bg-emerald-50 font-medium'}`}
            >
              <p className="text-sm">{n.message}</p>
              <p className="text-xs text-gray-500">{new Date(n.createdAt).toLocaleString()}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
