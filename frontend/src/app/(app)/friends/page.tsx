'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { errMsg } from '@/lib/auth';
import type { FriendsResponse } from '@/lib/types';

export default function FriendsPage() {
  const [data, setData] = useState<FriendsResponse | null>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api<FriendsResponse>('/friends'));
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      await api('/friends/request', { method: 'POST', body: JSON.stringify({ email }) });
      setEmail('');
      setInfo('Request sent!');
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function respond(id: number, action: 'accept' | 'decline') {
    setError('');
    try {
      await api(`/friends/${id}`, { method: 'PATCH', body: JSON.stringify({ action }) });
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';
  const card = 'divide-y divide-gray-200 rounded-2xl border border-gray-200';

  return (
    <div className="space-y-5">
      <form onSubmit={send} className="space-y-3 rounded-2xl border border-gray-200 p-4">
        <h2 className="font-semibold">Add a friend</h2>
        <input className={input} type="email" placeholder="Their email" value={email}
          onChange={(e) => setEmail(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {info && <p className="text-sm text-emerald-700">{info}</p>}
        <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">
          Send request
        </button>
      </form>

      {data && data.incoming.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Requests for you</h2>
          <ul className={card}>
            {data.incoming.map((r) => (
              <li key={r.friendshipId} className="flex items-center justify-between p-3">
                <div>
                  <p className="font-medium">{r.user.name}</p>
                  <p className="text-xs text-gray-500">{r.user.email}</p>
                </div>
                <div className="flex gap-3 text-sm">
                  <button onClick={() => respond(r.friendshipId, 'accept')} className="font-medium text-emerald-700">
                    Accept
                  </button>
                  <button onClick={() => respond(r.friendshipId, 'decline')} className="text-red-600">
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Friends</h2>
        <ul className={card}>
          {data?.friends.length === 0 && <li className="p-4 text-sm text-gray-500">No friends yet.</li>}
          {data?.friends.map((f) => (
            <li key={f.friendshipId} className="p-3">
              <p className="font-medium">{f.user.name}</p>
              <p className="text-xs text-gray-500">{f.user.email}</p>
            </li>
          ))}
        </ul>
      </section>

      {data && data.outgoing.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Waiting for a reply</h2>
          <ul className={card}>
            {data.outgoing.map((r) => (
              <li key={r.friendshipId} className="p-3">
                <p className="font-medium">{r.user.name}</p>
                <p className="text-xs text-gray-500">{r.user.email}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
