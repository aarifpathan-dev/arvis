import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '../hooks/useNow.ts';
import { playChime } from '../lib/audio.ts';
import { cn } from '../lib/cn.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { todayStats } from '../lib/tasks.ts';
import { stamp } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import { CornerMarks } from './HudFrame.tsx';

function CompletionRing({ value, empty }: { value: number; empty: boolean }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (empty ? 0 : value / 100) * circumference;
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 40 40" className="size-11" aria-hidden>
        <circle cx="20" cy="20" r={radius} fill="none" stroke="rgba(0,240,255,0.18)" strokeWidth="2" />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="#00f0ff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <div>
        <p className="font-display text-sm tabular-nums tracking-wider text-cyan-glow">{empty ? '—' : `${value}%`}</p>
        <p className="text-[9px] tracking-[0.16em] text-dim">{empty ? 'STANDBY' : 'TODAY'}</p>
      </div>
    </div>
  );
}

function AlertsArm() {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission;
  });
  if (permission === 'unsupported') return null;
  if (permission === 'granted') return <p className="text-[10px] tracking-[0.16em] text-cyan-glow">ALERTS LIVE</p>;
  if (permission === 'denied') return <p className="text-[10px] tracking-[0.16em] text-amber-glow">ALERTS BLOCKED</p>;
  return (
    <button
      type="button"
      className="text-[10px] tracking-[0.16em] text-amber-glow"
      onClick={() => {
        void requestNotificationPermission().then((next) => {
          if (next !== 'unsupported') setPermission(next);
        });
      }}
    >
      ARM ALERTS
    </button>
  );
}

export function TelemetryBar() {
  const now = useNow();
  const { status, nominal, muted, toggleMute, tasks, email, signOut, mode } = useCommandCenter();
  const stats = todayStats(tasks, now);

  return (
    <header className="hud-sheen relative border border-cyan-glow/30 bg-obsidian/75 px-3 py-3 shadow-[inset_0_1px_0_rgba(0,240,255,0.25)] backdrop-blur-md sm:px-4">
      <CornerMarks />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-sm tracking-[0.32em] text-cyan-glow sm:text-base">A.R.V.I.S.</p>
          <p className="text-[10px] tracking-[0.22em] text-dim">DAILY COMMAND CENTER</p>
          <p className="text-[10px] tracking-[0.18em] text-rose-glow">SOPHIE ON THE LINE</p>
        </div>
        <div className="min-w-[8.5rem] text-center">
          <p className="font-display text-2xl tabular-nums tracking-[0.16em] text-ink sm:text-3xl">{stamp(now, 'HH:mm:ss')}</p>
          <p className="text-[10px] tracking-[0.18em] text-dim">{stamp(now, 'EEE dd MMM yyyy').toUpperCase()}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className={cn('flex items-center justify-end gap-2 text-[10px] tracking-[0.14em]', nominal ? 'text-cyan-glow' : 'text-amber-glow')}>
              <span className={cn('inline-block size-1.5', nominal ? 'bg-cyan-glow shadow-[0_0_8px_#00f0ff]' : 'bg-amber-glow')} />
              {status}
            </p>
            <AlertsArm />
          </div>
          <CompletionRing value={stats.pct} empty={stats.total === 0} />
          <button
            type="button"
            aria-pressed={muted}
            aria-label={muted ? 'Unmute chime' : 'Mute chime'}
            className="grid size-11 place-items-center border border-cyan-glow/40 text-cyan-glow"
            onClick={() => {
              if (muted) playChime();
              toggleMute();
            }}
          >
            {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
          </button>
        </div>
      </div>
      {mode === 'cloud' && email && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-cyan-glow/15 pt-2 text-[10px] tracking-[0.14em] text-dim">
          <span className="truncate">{email}</span>
          <button type="button" className="text-cyan-glow" onClick={() => void signOut()}>
            SIGN OUT
          </button>
        </div>
      )}
    </header>
  );
}
