import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Trash2 } from 'lucide-react';
import { useNow } from '../hooks/useNow.ts';
import { cn } from '../lib/cn.ts';
import { isOverdue } from '../lib/daycycle.ts';
import type { Lens } from '../lib/presence.ts';
import { compareTasks, matchesFilter } from '../lib/tasks.ts';
import { formatDue } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import type { SnoozePreset } from '../types.ts';
import { Panel } from './HudFrame.tsx';
import { PriorityTag } from './PriorityTag.tsx';

const FILTERS: Lens[] = ['ALL', 'TODAY', 'LATE', 'UPCOMING', 'COMPLETED'];
const SNOOZES: Array<[SnoozePreset, string]> = [
  ['15m', '+15m'],
  ['1h', '+1h'],
  ['tomorrow', 'Tomorrow'],
];

export function TaskQueue() {
  const now = useNow();
  const reduce = useReducedMotion();
  const { tasks, completeTask, snoozeTask, deleteTask, editTask, lens, setLens } = useCommandCenter();
  const visible = tasks
    .filter((task) => (lens === 'LATE' ? isOverdue(task, now) : matchesFilter(task, lens, now)))
    .sort((a, b) => {
      if (lens === 'COMPLETED') {
        return new Date(b.completed_at ?? 0).getTime() - new Date(a.completed_at ?? 0).getTime();
      }
      return compareTasks(a, b);
    });

  return (
    <Panel
      className="scroll-mt-4"
      id="task-queue"
      title="TACTICAL QUEUE"
      action={
        <div className="flex max-w-full gap-1 overflow-x-auto">
          {FILTERS.map((item) => {
            const count = tasks.filter((task) => (item === 'LATE' ? isOverdue(task, now) : matchesFilter(task, item, now))).length;
            const active = lens === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setLens(item)}
                className={cn(
                  'min-h-9 shrink-0 px-2 font-display text-[9px] tracking-[0.14em]',
                  active ? 'bg-cyan-glow text-obsidian' : 'border border-cyan-glow/30 text-cyan-glow',
                )}
              >
                {item} {count}
              </button>
            );
          })}
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        <AnimatePresence mode="popLayout">
          {visible.map((task) => {
            const overdue = task.due_at !== null && !task.completed && new Date(task.due_at).getTime() < now.getTime();
            return (
              <motion.article
                layout
                key={task.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: reduce ? 0 : 0.18 }}
                className={cn(
                  'border bg-white/[0.02] px-3 py-3',
                  overdue && task.priority === 'CRITICAL' && 'animate-pulse border-red-500',
                  overdue && task.priority !== 'CRITICAL' && 'border-amber-glow',
                  !overdue && task.priority === 'CRITICAL' && 'border-amber-glow/45',
                  !overdue && task.priority !== 'CRITICAL' && 'border-cyan-glow/20',
                  task.completed && 'opacity-70',
                )}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    aria-pressed={task.completed}
                    aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
                    onClick={() => completeTask(task.id)}
                    className={cn(
                      'mt-0.5 grid size-5 shrink-0 place-items-center border',
                      task.completed ? 'border-cyan-glow bg-cyan-glow text-obsidian' : 'border-cyan-glow/70 text-transparent',
                    )}
                  >
                    <Check size={12} aria-hidden />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityTag priority={task.priority} />
                      <span className="text-[10px] tracking-[0.16em] text-dim">{task.category}</span>
                      {task.repeat && <span className="text-[10px] tracking-[0.16em] text-cyan-glow">{task.repeat.toUpperCase()}</span>}
                    </div>
                    <h3 className={cn('mt-1 text-sm break-words text-ink', task.completed && 'text-dim line-through')}>{task.title}</h3>
                    <p className={cn('mt-1 text-[11px] tracking-wide', overdue ? 'text-amber-glow' : 'text-dim')}>
                      {overdue ? `INCOMING · ${formatDue(task.due_at, now)}` : formatDue(task.due_at, now)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {!task.completed &&
                        SNOOZES.map(([preset, label]) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => snoozeTask(task.id, preset)}
                            className="min-h-9 border border-cyan-glow/30 px-2 text-[10px] tracking-[0.12em] text-cyan-glow"
                          >
                            {label}
                          </button>
                        ))}
                      <button
                        type="button"
                        onClick={() => editTask(task.id)}
                        className="min-h-9 border border-cyan-glow/30 px-2 text-[10px] tracking-[0.12em] text-cyan-glow"
                      >
                        EDIT
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => deleteTask(task.id)}
                        className="grid size-9 place-items-center border border-white/15 text-dim"
                      >
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
        {visible.length === 0 && <p className="text-sm text-dim">Queue empty for this filter.</p>}
      </div>
    </Panel>
  );
}
