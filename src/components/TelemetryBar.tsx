import { Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '../hooks/useNow.ts';
import { playChime } from '../lib/audio.ts';
import { cn } from '../lib/cn.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { stamp } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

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
  const { status, nominal, muted, toggleMute, email, signOut, mode } = useCommandCenter();

  return (
    <header className="flex flex-wrap items-end justify-between gap-4 sm:flex-nowrap">
      <div className="min-w-0">
        <p className="text-[10px] tracking-[0.28em] text-dim">A.R.V.I.S. / DESKTOP</p>
        <p className="font-display text-3xl tracking-[0.22em] text-cyan-glow sm:text-5xl">A.R.V.I.S.</p>
        <p className="text-[10px] tracking-[0.32em] text-cyan-glow/75">PERSONAL COMMAND SYSTEM</p>
      </div>
      <div className="mb-1 hidden items-center gap-3 md:flex">
        <p className={cn('flex items-center gap-2 text-[10px] tracking-[0.22em]', nominal ? 'text-cyan-glow' : 'text-amber-glow')}>
          <span className={cn('size-1.5 rounded-full', nominal ? 'bg-cyan-glow shadow-[0_0_8px_#3cf0ff]' : 'bg-amber-glow')} />
          {status}
        </p>
        <AlertsArm />
        <button
          type="button"
          aria-pressed={muted}
          aria-label={muted ? 'Unmute chime' : 'Mute chime'}
          className="grid size-9 place-items-center rounded-full border border-cyan-glow/40 text-cyan-glow"
          onClick={() => {
            if (muted) playChime();
            toggleMute();
          }}
        >
          {muted ? <VolumeX size={14} aria-hidden /> : <Volume2 size={14} aria-hidden />}
        </button>
      </div>
      <div className="text-right">
        <p className="font-display text-4xl tracking-[0.08em] text-cyan-glow sm:text-6xl">{stamp(now, 'HH:mm')}</p>
        <p className="text-[10px] tracking-[0.22em] text-dim">{stamp(now, 'EEE, dd MMM yyyy').toUpperCase()}</p>
      </div>
      {mode === 'cloud' && email && (
        <div className="flex basis-full items-center justify-between gap-3 text-[10px] tracking-[0.14em] text-dim">
          <span className="truncate">{email}</span>
          <button type="button" className="text-cyan-glow" onClick={() => void signOut()}>
            SIGN OUT
          </button>
        </div>
      )}
    </header>
  );
}
