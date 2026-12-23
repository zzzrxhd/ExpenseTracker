'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, Plus, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { errMsg } from '@/lib/auth';
import type { FriendsResponse, GroupSummary } from '@/lib/types';
import Avatar, { AvatarStack } from '@/components/Avatar';
import Modal from '@/components/Modal';
import { useFeedback } from '@/components/Feedback';

export default function GroupsPage() {
  const { toast } = useFeedback();
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [friends, setFriends] = useState<FriendsResponse['friends']>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<number[]>([]);

  const load = useCallback(async () => {
    try {
      const [g, f] = await Promise.all([
        api<GroupSummary[]>('/groups'),
        api<FriendsResponse>('/friends'),
      ]);
      setGroups(g);
      setFriends(f.friends);
    } catch (err) {
      toast(errMsg(err), 'error');
      setGroups([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  function toggle(id: number) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/groups', { method: 'POST', body: JSON.stringify({ name, memberIds: picked }) });
      toast('Group created');
      setOpen(false);
      setName('');
      setPicked([]);
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 px-3 py-2 text-base';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Split bills with the people you hang out with.</p>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
        >
          <Plus size={16} /> New group
        </button>
      </div>

      {groups === null && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-gray-100" />
          ))}
        </div>
      )}

      {groups && groups.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
            <Users size={24} />
          </span>
          <h2 className="mt-4 font-semibold">No groups yet</h2>
          <p className="mt-1 text-sm text-gray-500">
            Create a group for a trip, a dinner, or your barkada to split expenses evenly.
          </p>
          <button
            onClick={() => setOpen(true)}
            className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
          >
            Create your first group
          </button>
        </div>
      )}

      {groups && groups.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((g) => (
            <Link
              key={g.id}
              href={`/groups/${g.id}`}
              className="group flex flex-col gap-4 rounded-2xl border border-gray-200 p-4 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Users size={20} />
                  </span>
                  <div>
                    <p className="font-semibold">{g.name}</p>
                    <p className="text-xs text-gray-500">
                      {g.members.length} {g.members.length === 1 ? 'member' : 'members'}
                    </p>
                  </div>
                </div>
                <ChevronRight size={18} className="mt-1 text-gray-400 group-hover:text-emerald-600" />
              </div>
              <AvatarStack names={g.members.map((m) => m.name)} />
            </Link>
          ))}
        </div>
      )}

      <Modal open={open} title="New group" onClose={() => setOpen(false)}>
        <form onSubmit={create} className="space-y-4">
          <input className={input} placeholder="Group name (e.g. Baguio Trip)" value={name}
            onChange={(e) => setName(e.target.value)} required autoFocus />

          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">Invite friends</p>
            {friends.length === 0 ? (
              <p className="text-sm text-gray-500">
                You have no friends yet.{' '}
                <Link href="/friends" className="text-emerald-700 underline">Add some first</Link>.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {friends.map((f) => {
                  const on = picked.includes(f.user.id);
                  return (
                    <button
                      type="button"
                      key={f.user.id}
                      onClick={() => toggle(f.user.id)}
                      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                        on ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-gray-300 text-gray-600'
                      }`}
                    >
                      <Avatar name={f.user.name} size={22} />
                      {f.user.name}
                      {on && <Check size={14} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white">
            Create group
          </button>
        </form>
      </Modal>
    </div>
  );
}
