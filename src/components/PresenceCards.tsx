import { format } from 'date-fns';
import { createPortal } from 'react-dom';
import { dossierLine } from '../lib/presence.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function HoldCard() {
  const { hold, submitCommand } = useCommandCenter();
  if (!hold) return null;
  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-[55] px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <section className="mx-auto w-full max-w-lg border border-rose-glow/50 bg-[rgba(8,16,28,0.94)] p-4">
        <p className="font-display text-[10px] tracking-[0.22em] text-rose-glow">
          {hold.kind === 'plan' ? 'PROPOSED ORDERS' : hold.kind === 'clash' ? 'TIME CONFLICT' : 'AWAITING A TIME'}
        </p>
        <p className="mt-3 text-sm leading-6 text-ink">{hold.speech}</p>
        {hold.lines.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1 text-xs text-dim">
            {hold.lines.map((line) => (
              <li key={`${line.title}-${line.due_at}`}>
                {format(new Date(line.due_at), 'HH:mm')} · {line.title}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void submitCommand(hold.kind === 'time' ? '' : 'do it')}
            disabled={hold.kind === 'time'}
            className="min-h-11 bg-cyan-glow font-display text-[11px] tracking-[0.16em] text-obsidian disabled:opacity-40"
          >
            DO IT
          </button>
          <button
            type="button"
            onClick={() => void submitCommand('no')}
            className="min-h-11 border border-amber-glow/70 font-display text-[11px] tracking-[0.16em] text-amber-glow"
          >
            NO
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export function Dossier() {
  const { dossierId, tasks, closeDossier } = useCommandCenter();
  const task = tasks.find((item) => item.id === dossierId);
  if (!task) return null;
  return createPortal(
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-obsidian/80 px-4">
      <section className="w-full max-w-md border border-cyan-glow/50 bg-obsidian p-5 shadow-[0_0_40px_rgba(0,240,255,0.2)]">
        <p className="font-display text-[10px] tracking-[0.28em] text-cyan-glow">MISSION FILE</p>
        <h2 className="mt-3 text-2xl text-ink">{task.title}</h2>
        <p className="mt-4 text-sm leading-6 text-dim">{dossierLine(task, new Date())}</p>
        <button
          type="button"
          onClick={closeDossier}
          className="mt-6 min-h-11 w-full border border-cyan-glow/50 font-display text-[11px] tracking-[0.18em] text-cyan-glow"
        >
          CLOSE FILE
        </button>
      </section>
    </div>,
    document.body,
  );
}

export function WeeklyCard() {
  const { weekly, dismissWeekly } = useCommandCenter();
  if (!weekly) return null;
  return createPortal(
    <div className="fixed inset-0 z-[58] flex items-center justify-center bg-obsidian/75 px-4">
      <section className="w-full max-w-md border border-amber-glow/50 bg-[rgba(8,16,28,0.95)] p-5">
        <p className="font-display text-[10px] tracking-[0.28em] text-amber-glow">WEEKLY INTELLIGENCE</p>
        <p className="mt-4 text-lg leading-7 text-ink">{weekly}</p>
        <button
          type="button"
          onClick={dismissWeekly}
          className="mt-6 min-h-11 w-full bg-amber-glow font-display text-[11px] tracking-[0.18em] text-obsidian"
        >
          FILE THE BRIEF
        </button>
      </section>
    </div>,
    document.body,
  );
}
