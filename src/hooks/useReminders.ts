import { useCallback, useEffect, useRef } from 'react';
import { stamp } from '../lib/time.ts';
import { playChime } from '../lib/audio.ts';
import { pushBrowserNotification } from '../lib/notifications.ts';
import { pushTelegram } from '../lib/telegram.ts';
import type { Task } from '../types.ts';

const FIRED_KEY = 'arvis.fired';
const memoryFired = new Set<string>();

function readFired(): Set<string> {
  try {
    const raw = sessionStorage.getItem(FIRED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return new Set(memoryFired);
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set(memoryFired);
  }
}

function writeFired(keys: Set<string>): void {
  const list = [...keys].slice(-200);
  memoryFired.clear();
  for (const key of list) memoryFired.add(key);
  try {
    sessionStorage.setItem(FIRED_KEY, JSON.stringify(list));
  } catch {
    // Session storage can be blocked; the in-memory set still covers this tab.
  }
}

export function useReminders(
  tasks: Task[],
  muted: boolean,
  getToken: () => string | null,
  onFire: (task: Task) => void,
): void {
  const mutedRef = useRef(muted);
  const onFireRef = useRef(onFire);
  const getTokenRef = useRef(getToken);

  useEffect(() => {
    mutedRef.current = muted;
    onFireRef.current = onFire;
    getTokenRef.current = getToken;
  }, [muted, onFire, getToken]);

  const scan = useCallback(() => {
    const fired = readFired();
    const now = Date.now();
    let changed = false;
    for (const task of tasks) {
      if (task.completed || !task.reminder_at) continue;
      const when = new Date(task.reminder_at).getTime();
      if (Number.isNaN(when) || when > now) continue;
      const key = `${task.id}@${task.reminder_at}`;
      if (fired.has(key)) continue;
      fired.add(key);
      changed = true;
      if (!mutedRef.current) playChime();
      void pushBrowserNotification('A.R.V.I.S. // DIRECTIVE', task.title);
      const label = stamp(new Date(task.reminder_at), 'HH:mm');
      void pushTelegram(`A.R.V.I.S. // ${task.title} (${label})`, getTokenRef.current());
      onFireRef.current(task);
    }
    if (changed) writeFired(fired);
  }, [tasks]);

  useEffect(() => {
    scan();
    const id = window.setInterval(scan, 15000);
    const onWake = () => {
      if (document.visibilityState === 'visible') scan();
    };
    window.addEventListener('focus', scan);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', scan);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [scan]);
}
