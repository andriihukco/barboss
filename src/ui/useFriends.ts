import { useCallback, useRef, useState } from 'react';
import { store, type Friend } from '../net/store';

/** What the phone's friends screen shows and can do. `busy` is the id being answered or removed. */
export interface FriendsBox {
  list: Friend[] | null; error: string; busy: string | null;
  onLoad: () => void; onAnswer: (id: string, yes: boolean) => void; onRemove: (id: string) => void;
}
/** Requests waiting for the player's answer: the number on the phone's «Друзі» icon. */
export const waiting = (list: Friend[] | null): number => list?.filter((f) => f.state === 'in').length ?? 0;

/** The player's friends, loaded from the server; rows change at once and come back if the server refuses. */
export function useFriends(): FriendsBox & { reload: () => Promise<void> } {
  const [list, setList] = useState<Friend[] | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState<string | null>(null);
  const asked = useRef(0);
  const reload = useCallback(async () => {
    const n = ++asked.current;
    try { const l = await store.friends(); if (n === asked.current) { setList(l); setError(''); } } catch (e) { if (n === asked.current) setError((e as Error).message); }
  }, []);
  const onLoad = useCallback(() => void reload(), [reload]);
  const change = (id: string, local: (l: Friend[]) => Friend[], call: () => Promise<Friend[]>) => {
    const before = list;
    asked.current++; setBusy(id); setError(''); setList((l) => (l ? local(l) : l));
    void call().then((l) => setList(l), (e: Error) => { setList(before); setError(e.message); }).finally(() => setBusy(null));
  };
  return {
    list, error, busy, reload,
    onLoad,
    onAnswer: (id, yes) => change(id, (l) => (yes ? l.map((f) => (f.id === id ? { ...f, state: 'yes' as const } : f)) : l.filter((f) => f.id !== id)), () => store.answerFriend(id, yes)),
    onRemove: (id) => change(id, (l) => l.filter((f) => f.id !== id), () => store.removeFriend(id)),
  };
}
