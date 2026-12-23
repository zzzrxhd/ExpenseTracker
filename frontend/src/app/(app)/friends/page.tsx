'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { errMsg } from '@/lib/auth';
import type { FriendsResponse, PublicUser } from '@/lib/types';
import Avatar from '@/components/Avatar';
import { useFeedback } from '@/components/Feedback';

function PersonRow({ user, children }: { user: PublicUser; children?: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 p-3">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={user.name} />
        <div className="min-w-0">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-xs text-gray-500">{user.email}</p>
        </div>
      </div>
      {children}
    </li>
  );
}

export default function FriendsPage() {
  const { toast } = useFeedback();
  const [data, setData] = useState<FriendsResponse | null>(null);
  const [email, setEmail] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api<FriendsResponse>('/friends'));
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/friends/request', { method: 'POST', body: JSON.stringify({ email }) });
      setEmail('');
      toast('Friend request sent');
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  async function respond(id: number, action: 'accept' | 'decline') {
    try {
      await api(`/friends/${id}`, { method: 'PATCH', body: JSON.stringify({ action }) });
      toast(action === 'accept' ? 'Friend added' : 'Request declined');
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';
  const card = 'divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 shadow-sm';

  return (
    <div className="space-y-6">
      <form onSubmit={send} className="space-y-3 rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="font-semibold">Add a friend</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={input} type="email" placeholder="Their email" value={email}
            onChange={(e) => setEmail(e.target.value)} required />
          <button className="rounded-lg bg-emerald-600 px-5 py-2 font-medium text-white sm:shrink-0">
            Send request
          </button>
        </div>
      </form>

      {data && data.incoming.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-amber-700">Requests for you</h2>
          <ul className={card}>
            {data.incoming.map((r) => (
              <PersonRow key={r.friendshipId} user={r.user}>
                <div className="flex shrink-0 gap-3 text-sm">
                  <button onClick={() => respond(r.friendshipId, 'accept')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white">
                    Accept
                  </button>
                  <button onClick={() => respond(r.friendshipId, 'decline')} className="text-gray-500">
                    Decline
                  </button>
                </div>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-semibold">Your friends</h2>
        <ul className={card}>
          {data?.friends.length === 0 && (
            <li className="p-5 text-sm text-gray-500">
              No friends yet. Add someone by email above to start splitting expenses and tracking loans.
            </li>
          )}
          {data?.friends.map((f) => <PersonRow key={f.friendshipId} user={f.user} />)}
        </ul>
      </section>

      {data && data.outgoing.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">Waiting for a reply</h2>
          <ul className={card}>
            {data.outgoing.map((r) => (
              <PersonRow key={r.friendshipId} user={r.user}>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">Pending</span>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
