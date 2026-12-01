import { isSameDay } from 'date-fns';
import { useNow } from '../hooks/useNow.ts';
import { stamp } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

const START = 6;
const END = 22;

export function DayClock() {
  const now = useNow();
  const { tasks, editTask } = useCommandCenter();
  const span = (END - START) * 60;
  const marks = tasks.filter((task) => !task.completed && task.due_at && isSameDay(new Date(task.due_at), now));
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowPct = ((nowMinutes - START * 60) / span) * 100;
  const outside = marks.filter((task) => {
    const due = new Date(task.due_at ?? '');
    const minutes = due.getHours() * 60 + due.getMinutes();
    return minutes < START * 60 || minutes > END * 60;
  });

  return (
    <section className="hud-card px-3 py-3 sm:px-4" aria-label="Today on the clock">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[10px] tracking-[0.28em] text-cyan-glow">TODAY</p>
        <p className="text-[10px] tracking-[0.16em] text-dim">{marks.length === 0 ? 'CLEAR' : `${marks.length} MARKED`}</p>
      </div>
      <div className="relative mt-3 h-8">
        <div className="absolute top-3 right-0 left-0 h-px bg-cyan-glow/30" />
        {nowPct >= 0 && nowPct <= 100 && <div className="absolute top-1 h-5 w-px bg-amber-glow" style={{ left: `${nowPct}%` }} />}
        {marks.map((task) => {
          const due = new Date(task.due_at ?? '');
          const pct = ((due.getHours() * 60 + due.getMinutes() - START * 60) / span) * 100;
          if (pct < 0 || pct > 100) return null;
          return (
            <button
              key={task.id}
              type="button"
              title={`${task.title} ${stamp(due, 'HH:mm')}`}
              aria-label={`${task.title} at ${stamp(due, 'HH:mm')}`}
              onClick={() => editTask(task.id)}
              className="absolute top-1.5 size-3 -translate-x-1/2 rounded-full bg-cyan-glow shadow-[0_0_10px_#3cf0ff]"
              style={{ left: `${pct}%` }}
            />
          );
        })}
      </div>
      <div className="flex justify-between text-[9px] tracking-[0.14em] text-dim">
        <span>06</span>
        <span>10</span>
        <span>14</span>
        <span>18</span>
        <span>22</span>
      </div>
      {outside.length > 0 && (
        <p className="mt-2 truncate text-[10px] tracking-wide text-dim">
          {outside.map((task) => `${stamp(new Date(task.due_at ?? ''), 'HH:mm')} ${task.title}`).join(' · ')}
        </p>
      )}
    </section>
  );
}
