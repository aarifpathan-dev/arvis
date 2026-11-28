import { useCallback, useEffect, useRef } from 'react';
import { alarmsHeld, isQuiet } from '../lib/daycycle.ts';
import { stamp } from '../lib/time.ts';
import { playChime } from '../lib/audio.ts';
import { armBackgroundReminders, pushBrowserNotification, settleReminderNotifications, syncAppBadge } from '../lib/notifications.ts';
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
      if (Number.isNaN(when) || when > now || isQuiet(new Date())) continue;
      const key = `${task.id}@${task.reminder_at}`;
      const already = fired.has(key);
      const held = alarmsHeld();
      if (!already) {
        fired.add(key);
        changed = true;
        if (!held && !mutedRef.current) {
          playChime();
          void pushBrowserNotification('A.R.V.I.S. // DIRECTIVE', task.title, key);
          const label = stamp(new Date(task.reminder_at), 'HH:mm');
          void pushTelegram(`A.R.V.I.S. // ${task.title} (${label})`, getTokenRef.current());
        }
      }
      onFireRef.current(task);
    }
    if (changed) writeFired(fired);
    const dueTags = tasks
      .filter((task) => !task.completed && task.reminder_at && new Date(task.reminder_at).getTime() <= Date.now())
      .map((task) => `${task.id}@${task.reminder_at}`);
    void syncAppBadge(dueTags.length);
    void settleReminderNotifications(dueTags);
  }, [tasks]);

  useEffect(() => {
    const reminders = tasks
      .filter((task) => !task.completed && task.reminder_at)
      .map((task) => ({
        id: `${task.id}@${task.reminder_at}`,
        title: task.title,
        at: new Date(task.reminder_at ?? '').getTime(),
      }))
      .filter((item) => Number.isFinite(item.at) && item.at > Date.now())
      .sort((left, right) => left.at - right.at);
    armBackgroundReminders(reminders);
    scan();
    const nextAt = reminders[0]?.at;
    const delay = nextAt === undefined ? undefined : Math.max(0, nextAt - Date.now());
    const exact = delay !== undefined && delay < 2_147_483_647 ? window.setTimeout(scan, delay) : undefined;
    const id = window.setInterval(scan, 15000);
    const onWake = () => {
      if (document.visibilityState === 'visible') scan();
    };
    window.addEventListener('focus', scan);
    document.addEventListener('visibilitychange', onWake);
    const onOpen = (event: MessageEvent) => {
      const data = event.data as { type?: string } | null;
      if (data?.type === 'arvis-open') scan();
    };
    navigator.serviceWorker?.addEventListener('message', onOpen);
    return () => {
      window.clearInterval(id);
      if (exact !== undefined) window.clearTimeout(exact);
      window.removeEventListener('focus', scan);
      document.removeEventListener('visibilitychange', onWake);
      navigator.serviceWorker?.removeEventListener('message', onOpen);
    };
  }, [scan, tasks]);
}
