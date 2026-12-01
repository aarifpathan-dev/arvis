import { useNow } from '../hooks/useNow.ts';
import { cn } from '../lib/cn.ts';
import { activeMissions } from '../lib/tasks.ts';
import { formatCountdown } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import { Panel } from './HudFrame.tsx';
import { PriorityTag } from './PriorityTag.tsx';

export function MissionPanel() {
  const now = useNow();
  const { tasks, completeTask, startFocus, openDossier, editTask } = useCommandCenter();
  const missions = activeMissions(tasks);

  return (
    <Panel title="ACTIVE MISSIONS" action={<span className="text-[10px] tracking-[0.16em] text-dim">TOP 3</span>}>
      {missions.length === 0 ? (
        <p className="text-sm text-dim">No active missions. The board is clear.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {missions.map((task, index) => {
            const countdown = formatCountdown(task.due_at, now);
            return (
              <article
                key={task.id}
                className={cn(
                  'flex flex-col border bg-black/30 p-4',
                  countdown.overdue && task.priority === 'CRITICAL' && 'animate-pulse border-red-500',
                  countdown.overdue && task.priority !== 'CRITICAL' && 'border-amber-glow',
                  !countdown.overdue && task.priority === 'CRITICAL' && 'border-amber-glow/60',
                  !countdown.overdue && task.priority !== 'CRITICAL' && 'border-cyan-glow/30',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-[10px] tracking-[0.22em] text-dim">MISSION 0{index + 1}</p>
                  <PriorityTag priority={task.priority} />
                </div>
                <button type="button" onClick={() => editTask(task.id)} className="mt-3 text-left text-sm leading-5 text-ink">
                  {task.title}
                </button>
                <p className={cn('mt-4 font-display text-[10px] tracking-[0.28em]', countdown.overdue ? 'text-amber-glow' : 'text-dim')}>
                  {countdown.caption}
                </p>
                <p className={cn('font-display text-3xl tabular-nums', countdown.overdue ? 'text-amber-glow' : 'text-cyan-glow')}>
                  {countdown.label}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => openDossier(task.id)}
                    className="min-h-11 border border-gold-glow/60 font-display text-[10px] tracking-[0.14em] text-gold-glow"
                  >
                    BRIEF
                  </button>
                  <button
                    type="button"
                    onClick={() => startFocus('task', task.id, 25)}
                    className="min-h-11 border border-amber-glow/70 font-display text-[10px] tracking-[0.16em] text-amber-glow"
                  >
                    ENGAGE
                  </button>
                  <button
                    type="button"
                    onClick={() => completeTask(task.id)}
                    className="min-h-11 border border-cyan-glow/50 font-display text-[10px] tracking-[0.16em] text-cyan-glow"
                  >
                    COMPLETE
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
