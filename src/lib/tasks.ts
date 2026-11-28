import { isSameDay } from 'date-fns';
import type { Priority, Task, TaskFilter } from '../types.ts';
import { isDueByEndOfToday } from './time.ts';

const RANK: Record<Priority, number> = { CRITICAL: 0, HIGH: 1, ROUTINE: 2 };

export function compareTasks(a: Task, b: Task): number {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  const byPriority = RANK[a.priority] - RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  const aDue = a.due_at ? new Date(a.due_at).getTime() : Number.POSITIVE_INFINITY;
  const bDue = b.due_at ? new Date(b.due_at).getTime() : Number.POSITIVE_INFINITY;
  if (aDue !== bDue) return aDue - bDue;
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}

export function matchesFilter(task: Task, filter: TaskFilter, now: Date): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'COMPLETED') return task.completed;
  if (filter === 'UPCOMING') {
    return !task.completed && task.due_at !== null && !isDueByEndOfToday(task.due_at, now);
  }
  if (task.completed) return false;
  if (!task.due_at) return true;
  return isDueByEndOfToday(task.due_at, now);
}

export function activeMissions(tasks: Task[]): Task[] {
  return tasks.filter((task) => !task.completed).sort(compareTasks).slice(0, 3);
}

export function todayStats(tasks: Task[], now: Date): { done: number; total: number; pct: number } {
  const relevant = tasks.filter((task) => {
    if (task.completed) return task.completed_at !== null && isSameDay(new Date(task.completed_at), now);
    if (!task.due_at) return false;
    return isDueByEndOfToday(task.due_at, now);
  });
  const done = relevant.filter((task) => task.completed).length;
  const total = relevant.length;
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}
