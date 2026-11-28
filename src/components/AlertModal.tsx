import { useEffect, useRef } from 'react';
import { useNow } from '../hooks/useNow.ts';
import { formatCountdown, stamp } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function AlertModal() {
  const { alerts, completeTask, snoozeTask } = useCommandCenter();
  const now = useNow();
  const current = alerts[0];
  const actionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    actionRef.current?.focus();
  }, [current?.id, current?.reminder_at]);

  if (!current) return null;
  const countdown = formatCountdown(current.due_at, now);
  const when = current.reminder_at ? stamp(new Date(current.reminder_at), 'HH:mm') : countdown.label;

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-obsidian/75 px-4 py-6 backdrop-blur-sm sm:place-items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alert-title"
        className="w-full max-w-md border border-amber-glow/80 bg-obsidian/95 p-5 shadow-[0_0_42px_rgba(255,170,0,0.28)]"
      >
        <p className="font-display text-[10px] tracking-[0.28em] text-amber-glow">REMINDER ARMED</p>
        {alerts.length > 1 && <p className="mt-1 text-[10px] tracking-[0.16em] text-dim">1 / {alerts.length}</p>}
        <h2 id="alert-title" className="mt-3 text-lg text-ink">
          {current.title}
        </h2>
        <p className="mt-2 text-xs tracking-[0.16em] text-dim">
          {current.priority} · {current.category} · {when}
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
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
    </div>
  );
}
