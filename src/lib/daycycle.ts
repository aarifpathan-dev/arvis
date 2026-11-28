import type { Habit, Task } from '../types.ts';
import { callsign } from './callsign.ts';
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
  const lines = [`Good morning, ${callsign()}. ${open.length} mission${open.length === 1 ? ' is' : 's are'} live.`];
  if (critical) lines.push(`Critical contact: ${critical.title}.`);
  else if (overdue[0]) lines.push(`${overdue.length} overdue. First is ${overdue[0].title}.`);
  else lines.push('No critical contacts.');
  if (atRisk) lines.push(`${atRisk.habit.name} streak is ${atRisk.streak}, and today is still open.`);
  else lines.push('The habit matrix is holding.');
  return lines.join(' ');
}

export function debriefCopy(tasks: Task[], habits: Habit[], now: Date): string {
  const done = tasks.filter((task) => task.completed && task.completed_at && dayKey(new Date(task.completed_at)) === dayKey(now)).length;
  const slipped = openTasks(tasks).filter((task) => isOverdue(task, now));
  const longest = habits
    .map((habit) => ({ name: habit.name, streak: streakCount(habit.completions, now) }))
    .sort((a, b) => b.streak - a.streak)[0];
  const streakLine = longest && longest.streak > 0 ? `Longest streak is ${longest.streak} on ${longest.name}.` : 'No active streak.';
  return `Debrief, ${callsign()}. ${done} completed today. ${slipped.length} still open. ${streakLine}`;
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
