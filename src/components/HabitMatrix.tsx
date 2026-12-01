import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNow } from '../hooks/useNow.ts';
import { cn } from '../lib/cn.ts';
import { dayKey, lastSevenDays, stamp, streakCount } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import { Panel } from './HudFrame.tsx';

export function HabitMatrix() {
  const now = useNow(30000);
  const { habits, addHabit, toggleHabit, deleteHabit, startFocus, setHabitNudge } = useCommandCenter();
  const [name, setName] = useState('');
  const days = lastSevenDays(now);

  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    const next = name;
    setName('');
    void addHabit(next);
  };

  return (
    <Panel title="DAILY PROTOCOL MATRIX" id="habit-matrix" className="scroll-mt-4">
      <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,1.25rem)] gap-y-2 gap-x-1">
        <span />
        {days.map((day, index) => (
          <span
            key={dayKey(day)}
            className={cn('text-center text-[9px] tracking-wider', index === days.length - 1 ? 'text-amber-glow' : 'text-dim')}
          >
            {stamp(day, 'EEEEE')}
          </span>
        ))}
        {habits.map((habit) => {
          const streak = streakCount(habit.completions, now);
          return (
            <div key={habit.id} className="col-span-full grid grid-cols-subgrid items-center">
              <div className="flex min-w-0 items-center gap-1 pr-1">
                <div className="min-w-0">
                  <p className="truncate text-xs text-ink">{habit.name}</p>
                  <p className={cn('text-[9px] tracking-[0.14em]', streak >= 7 ? 'text-cyan-glow' : 'text-amber-glow')}>
                    {streak >= 7 ? `LOCKED ${String(streak).padStart(2, '0')}` : `STREAK ${String(streak).padStart(2, '0')}`}
                  </p>
                  <input
                    type="time"
                    aria-label={`Nudge time for ${habit.name}`}
                    value={habit.nudge_at ?? ''}
                    onChange={(event) => setHabitNudge(habit.id, event.target.value || null)}
                    className="mt-1 w-full max-w-28 border border-cyan-glow/20 bg-transparent px-1 py-0.5 text-[10px] text-cyan-glow outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => startFocus('habit', habit.id, 25)}
                  className="shrink-0 text-[9px] tracking-[0.12em] text-cyan-glow"
                >
                  FOCUS
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${habit.name}`}
                  onClick={() => deleteHabit(habit.id)}
                  className="grid size-7 shrink-0 place-items-center text-dim"
                >
                  <Trash2 size={12} aria-hidden />
                </button>
              </div>
              {days.map((day, index) => {
                const key = dayKey(day);
                const done = habit.completions.includes(key);
                const today = index === days.length - 1;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={done}
                    aria-label={`${habit.name} ${stamp(day, 'EEE')}`}
                    onClick={() => toggleHabit(habit.id, key)}
                    className={cn(
                      'size-5 justify-self-center border',
                      done && streak >= 7 && 'border-cyan-glow bg-cyan-glow shadow-[0_0_14px_#00f0ff]',
                      done && streak < 7 && 'border-cyan-glow bg-cyan-glow shadow-[0_0_10px_#00f0ff]',
                      !done && !today && 'border-amber-glow/70 bg-[linear-gradient(135deg,transparent_46%,#ffaa00_47%,#ffaa00_53%,transparent_54%)]',
                      !done && today && 'border-amber-glow',
                    )}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
      {habits.length === 0 && <p className="mt-3 text-sm text-dim">No protocols yet. Add one below or type “habit Run”.</p>}
      <form onSubmit={onAdd} className="mt-4 flex gap-2">
        <label className="sr-only" htmlFor="habit-name">
          Protocol name
        </label>
        <input
          id="habit-name"
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
          placeholder="New protocol"
          className="min-w-0 flex-1 border border-cyan-glow/30 bg-black/40 px-3 py-2 text-ink outline-none placeholder:text-dim"
        />
        <button
          type="submit"
          disabled={name.trim().length === 0}
          className="min-h-11 border border-cyan-glow/40 px-3 font-display text-[10px] tracking-[0.16em] text-cyan-glow disabled:opacity-40"
        >
          ADD
        </button>
      </form>
    </Panel>
  );
}
