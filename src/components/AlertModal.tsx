import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNow } from '../hooks/useNow.ts';
import { isQuiet } from '../lib/daycycle.ts';
import { speakReminder } from '../lib/speech.ts';
import { formatCountdown, stamp } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function AlertModal() {
  const { alerts, completeTask, snoozeTask, muted } = useCommandCenter();
  const now = useNow();
  const current = alerts[0];
  const actionRef = useRef<HTMLButtonElement>(null);
  const spokenRef = useRef<string | null>(null);

  useEffect(() => {
    actionRef.current?.focus();
  }, [current?.id, current?.reminder_at]);

  useEffect(() => {
    if (!current || muted || isQuiet(new Date())) return;
    const key = `${current.id}@${current.reminder_at}`;
    const speak = () => {
      if (document.visibilityState !== 'visible' || spokenRef.current === key) return;
      spokenRef.current = key;
      speakReminder(current.title);
    };
    speak();
    document.addEventListener('visibilitychange', speak);
    return () => document.removeEventListener('visibilitychange', speak);
  }, [current, muted]);

  if (!current) return null;
  const countdown = formatCountdown(current.due_at, now);
  const when = current.reminder_at ? stamp(new Date(current.reminder_at), 'HH:mm') : countdown.label;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex min-h-dvh flex-col justify-center bg-obsidian px-5 py-8 sm:bg-obsidian/80 sm:px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alert-title"
        className="mx-auto flex w-full max-w-md flex-col border border-amber-glow/80 bg-obsidian px-5 py-8 shadow-[0_0_42px_rgba(255,170,0,0.28)]"
      >
        <p className="font-display text-[10px] tracking-[0.28em] text-amber-glow">REMINDER LIVE</p>
        {alerts.length > 1 && <p className="mt-1 text-[10px] tracking-[0.16em] text-dim">1 / {alerts.length}</p>}
        <p className="mt-6 font-display text-[10px] tracking-[0.22em] text-dim">{countdown.caption}</p>
        <p className="mt-1 font-display text-4xl tabular-nums tracking-[0.12em] text-amber-glow">{countdown.label}</p>
        <h2 id="alert-title" className="mt-6 text-2xl text-ink">
          {current.title}
        </h2>
        <p className="mt-2 text-xs tracking-[0.16em] text-dim">
          {current.priority} · {current.category} · {when}
        </p>
        <div className="mt-8 grid gap-2">
          <button
            ref={actionRef}
            type="button"
            onClick={() => completeTask(current.id)}
            className="min-h-11 bg-cyan-glow font-display text-[11px] tracking-[0.18em] text-obsidian"
          >
            COMPLETE
          </button>
          <button
            type="button"
            onClick={() => snoozeTask(current.id, '15m')}
            className="min-h-11 border border-amber-glow/70 font-display text-[11px] tracking-[0.18em] text-amber-glow"
          >
            SNOOZE 15M
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
