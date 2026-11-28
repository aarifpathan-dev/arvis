import { createPortal } from 'react-dom';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function DebriefCard() {
  const { debrief, dismissDebrief } = useCommandCenter();
  if (!debrief) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-obsidian/70 px-4 py-6 sm:items-center">
      <section className="w-full max-w-md border border-cyan-glow/40 bg-[rgba(8,16,28,0.92)] p-5 backdrop-blur-md">
        <p className="font-display text-[10px] tracking-[0.28em] text-cyan-glow">END OF DAY DEBRIEF</p>
        <p className="mt-4 text-lg leading-7 text-ink">{debrief}</p>
        <button
          type="button"
          onClick={dismissDebrief}
          className="mt-6 min-h-11 w-full bg-cyan-glow font-display text-[11px] tracking-[0.18em] text-obsidian"
        >
          ACKNOWLEDGE
        </button>
      </section>
    </div>,
    document.body,
  );
}
