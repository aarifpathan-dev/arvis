import { addDays, addMinutes, setHours, setMilliseconds, setMinutes, setSeconds } from 'date-fns';
import type { Habit, Priority, Task } from '../types.ts';
import { dayKey } from './time.ts';

function upcomingClock(now: Date, hour: number, minute = 0): Date {
  let due = setMilliseconds(setSeconds(setMinutes(setHours(now, hour), minute), 0), 0);
  if (due.getTime() <= now.getTime() + 5 * 60 * 1000) due = addDays(due, 1);
  return due;
}

function makeTask(
  title: string,
  due: Date | null,
  priority: Priority,
  category: string,
  completed = false,
  completedAt: Date | null = null,
): Task {
  const timestamp = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    user_id: 'local',
    title,
    due_at: due ? due.toISOString() : null,
    reminder_at: completed || !due ? null : due.toISOString(),
    priority,
    category,
    completed,
    completed_at: completedAt ? completedAt.toISOString() : null,
    repeat: null,
    created_at: timestamp,
    updated_at: timestamp,
  };
}

export function buildSeedTasks(now = new Date()): Task[] {
  return [
    makeTask('Stabilize production uplink', addMinutes(now, 90), 'CRITICAL', 'OPS'),
    makeTask('Review server logs', upcomingClock(now, 18), 'HIGH', 'OPS'),
    makeTask('Hydration protocol', addMinutes(now, 45), 'ROUTINE', 'HEALTH'),
    makeTask('Morning systems check', addMinutes(now, -60), 'ROUTINE', 'OPS', true, addMinutes(now, -30)),
  ];
}

function makeHabit(name: string, completions: string[]): Habit {
  return {
    id: crypto.randomUUID(),
    user_id: 'local',
    name,
    completions,
    nudge_at: null,
    created_at: new Date().toISOString(),
  };
}

export function buildSeedHabits(now = new Date()): Habit[] {
  const days = (offsets: number[]) => offsets.map((offset) => dayKey(addDays(now, -offset)));
  return [
    makeHabit('Strength', days([1, 2, 3, 4, 5])),
    makeHabit('Deep work', days([1, 2, 4])),
    makeHabit('Hydrate', days([1, 2, 3])),
    makeHabit('Read', days([2])),
  ];
}
