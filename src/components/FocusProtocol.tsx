import { createPortal } from 'react-dom';
import { useNow } from '../hooks/useNow.ts';
import { formatCountdown } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function FocusProtocol() {
  const { focus, cancelFocus } = useCommandCenter();
  const now = useNow();
  if (!focus) return null;
  const countdown = formatCountdown(new Date(focus.endsAt).toISOString(), now);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex min-h-dvh flex-col justify-center bg-obsidian px-5">
      <div className="mx-auto w-full max-w-md border border-cyan-glow/50 bg-obsidian px-5 py-8 shadow-[0_0_42px_rgba(0,240,255,0.25)]">
        <p className="font-display text-[10px] tracking-[0.28em] text-cyan-glow">FOCUS PROTOCOL</p>
        <h2 className="mt-4 text-2xl text-ink">{focus.title}</h2>
        <p className="mt-6 font-display text-[10px] tracking-[0.22em] text-dim">{countdown.caption}</p>
        <p className="font-display text-5xl tabular-nums text-cyan-glow">{countdown.label}</p>
        <button
          type="button"
          onClick={cancelFocus}
          className="mt-8 min-h-11 w-full border border-amber-glow/70 font-display text-[11px] tracking-[0.18em] text-amber-glow"
        >
          ABORT
        </button>
      </div>
    </div>,
    document.body,
  );
}
