import { createPortal } from 'react-dom';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function LeftoverCard() {
  const { leftoverOpen, leftovers, settleLeftover, dismissLeftovers } = useCommandCenter();
  if (!leftoverOpen || leftovers.length === 0) return null;
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-obsidian/70 px-4 py-6 sm:items-center">
      <section className="w-full max-w-md border border-cyan-glow/40 bg-[rgba(8,16,28,0.94)] p-5 backdrop-blur-md">
        <p className="font-display text-[10px] tracking-[0.28em] text-cyan-glow">FROM EARLIER</p>
        <p className="mt-3 text-sm leading-6 text-ink">These stayed open past their day. Keep one, bring it onto today, or drop it.</p>
        <ul className="mt-4 flex flex-col gap-3">
          {leftovers.map((task) => (
            <li key={task.id} className="border border-cyan-glow/20 px-3 py-3">
              <p className="text-sm text-ink">{task.title}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                <button type="button" onClick={() => settleLeftover(task.id, 'keep')} className="min-h-9 border border-cyan-glow/30 px-2 text-[10px] tracking-[0.12em] text-cyan-glow">
                  KEEP
                </button>
                <button type="button" onClick={() => settleLeftover(task.id, 'today')} className="min-h-9 bg-cyan-glow px-2 text-[10px] tracking-[0.12em] text-obsidian">
                  TODAY
                </button>
                <button type="button" onClick={() => settleLeftover(task.id, 'drop')} className="min-h-9 border border-white/15 px-2 text-[10px] tracking-[0.12em] text-dim">
                  DROP
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={dismissLeftovers} className="mt-4 min-h-11 w-full border border-cyan-glow/30 font-display text-[10px] tracking-[0.18em] text-cyan-glow">
          LEAVE THEM
        </button>
      </section>
    </div>,
    document.body,
  );
}
