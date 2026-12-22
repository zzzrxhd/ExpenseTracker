'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { errMsg } from '@/lib/auth';
import type { FriendsResponse, GroupSummary } from '@/lib/types';

export default function GroupsPage() {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [friends, setFriends] = useState<FriendsResponse['friends']>([]);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [g, f] = await Promise.all([
        api<GroupSummary[]>('/groups'),
        api<FriendsResponse>('/friends'),
      ]);
      setGroups(g);
      setFriends(f.friends);
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function toggle(id: number) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/groups', { method: 'POST', body: JSON.stringify({ name, memberIds: picked }) });
      setName('');
      setPicked([]);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';

  return (
    <div className="space-y-5">
      <form onSubmit={create} className="space-y-3 rounded-2xl border border-gray-200 p-4">
        <h2 className="font-semibold">New group</h2>
        <input className={input} placeholder="Group name (e.g. Baguio Trip)" value={name}
          onChange={(e) => setName(e.target.value)} required />
        {friends.length === 0 ? (
          <p className="text-sm text-gray-500">Add some friends first to invite them.</p>
        ) : (
          <div className="space-y-1">
            <p className="text-sm text-gray-600">Invite friends:</p>
            {friends.map((f) => (
              <label key={f.user.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={picked.includes(f.user.id)}
                  onChange={() => toggle(f.user.id)} />
                {f.user.name}
              </label>
            ))}
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded-lg bg-emerald-600 py-2 font-medium text-white">
          Create group
        </button>
      </form>

      <section>
        <h2 className="mb-2 font-semibold">Your groups</h2>
        <ul className="divide-y divide-gray-200 rounded-2xl border border-gray-200">
          {groups.length === 0 && <li className="p-4 text-sm text-gray-500">No groups yet.</li>}
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} className="block p-3">
                <p className="font-medium">{g.name}</p>
                <p className="text-xs text-gray-500">{g.members.map((m) => m.name).join(', ')}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
