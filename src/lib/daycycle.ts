import type { Habit, Task } from '../types.ts';
import { callsign } from './callsign.ts';
import { listLeftovers } from './schedule.ts';
import { dayKey, streakCount } from './time.ts';

const BRIEFED = 'arvis.briefed';
const DEBRIEFED = 'arvis.debriefed';
const DEBRIEF_AT = 'arvis.debriefAt';

let alarmHoldUntil = 0;

export type BoardPressure = 'clear' | 'nominal' | 'threat';

export function isQuiet(now: Date): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes >= 23 * 60 || minutes < 7 * 60;
}

export function alarmsHeld(): boolean {
  return Date.now() < alarmHoldUntil;
}

export function holdAlarms(ms = 20000): void {
  alarmHoldUntil = Date.now() + ms;
}

export function debriefClock(): string {
  try {
    return localStorage.getItem(DEBRIEF_AT) ?? '21:00';
  } catch {
    return '21:00';
  }
}

export function saveDebriefClock(value: string): void {
  if (!/^\d{2}:\d{2}$/.test(value)) return;
  try {
    localStorage.setItem(DEBRIEF_AT, value);
  } catch {
    // The chosen time still applies for this session.
  }
}

export function isOverdue(task: Task, now: Date): boolean {
  return !task.completed && task.due_at !== null && new Date(task.due_at).getTime() < now.getTime();
}

export function boardPressure(tasks: Task[], now: Date): BoardPressure {
  const open = tasks.filter((task) => !task.completed);
  if (open.length === 0) return 'clear';
  if (open.some((task) => task.priority === 'CRITICAL' || isOverdue(task, now))) return 'threat';
  return 'nominal';
}

function openTasks(tasks: Task[]): Task[] {
  return tasks.filter((task) => !task.completed);
}

export function morningBrief(tasks: Task[], habits: Habit[], now: Date): string {
  const open = openTasks(tasks);
  const critical = open.find((task) => task.priority === 'CRITICAL');
  const overdue = open.filter((task) => isOverdue(task, now));
  const today = dayKey(now);
  const atRisk = habits
    .map((habit) => ({ habit, streak: streakCount(habit.completions, now) }))
    .filter((item) => item.streak > 0 && !item.habit.completions.includes(today))
    .sort((a, b) => b.streak - a.streak)[0];
  const lines = [`Good morning, ${callsign()}. Welcome back. ${open.length} thing${open.length === 1 ? ' is' : 's are'} waiting for you.`];
  if (critical) lines.push(`The one I'd start with is ${critical.title}.`);
  else if (overdue[0]) lines.push(`${overdue.length} could use a little care. ${overdue[0].title} is first.`);
  else lines.push('Nothing is pressing. You have a clear start.');
  if (atRisk) lines.push(`${atRisk.habit.name} is on a ${atRisk.streak} day streak, and today is still open for it.`);
  else lines.push('Your habits are in a good place.');
  const missed = listLeftovers(tasks, now);
  if (missed.length === 1) lines.push(`${missed[0]?.title ?? 'One task'} is still open from earlier. You can keep it, move it to today, or drop it.`);
  else if (missed.length > 1) lines.push(`${missed.length} are still open from earlier. You can keep them, move them to today, or drop them.`);
  return lines.join(' ');
}

export function debriefCopy(tasks: Task[], habits: Habit[], now: Date): string {
  const done = tasks.filter((task) => task.completed && task.completed_at && dayKey(new Date(task.completed_at)) === dayKey(now)).length;
  const slipped = openTasks(tasks).filter((task) => isOverdue(task, now));
  const longest = habits
    .map((habit) => ({ name: habit.name, streak: streakCount(habit.completions, now) }))
    .sort((a, b) => b.streak - a.streak)[0];
  const streakLine = longest && longest.streak > 0 ? `Your longest streak is ${longest.streak} days of ${longest.name}. I'm proud of that.` : 'A quiet day for streaks, and that is all right.';
  return `That's a wrap, ${callsign()}. You finished ${done} today, and ${slipped.length} can wait until tomorrow. ${streakLine}`;
}

export function claimMorning(now: Date): boolean {
  if (isQuiet(now)) return false;
  const today = dayKey(now);
  try {
    if (localStorage.getItem(BRIEFED) === today) return false;
    localStorage.setItem(BRIEFED, today);
  } catch {
    return false;
  }
  holdAlarms();
  return true;
}

export function debriefDue(now: Date): boolean {
  if (isQuiet(now)) return false;
  const [hour, minute] = debriefClock().split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < hour * 60 + minute) return false;
  try {
    return localStorage.getItem(DEBRIEFED) !== dayKey(now);
  } catch {
    return false;
  }
}

export function markDebriefed(now: Date): void {
  try {
    localStorage.setItem(DEBRIEFED, dayKey(now));
  } catch {
    // Dismiss still closes the card for this view.
  }
}
