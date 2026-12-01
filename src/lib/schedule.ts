import { addDays, addMinutes } from 'date-fns';
import type { RepeatRule, Task } from '../types.ts';
import { dayKey } from './time.ts';

export function inferRepeat(text: string): RepeatRule | null {
  if (/\bevery\s+weekday\b|\beach\s+weekday\b|\bon\s+weekdays\b|\bevery\s+work(?:ing)?\s+day\b/i.test(text)) return 'weekdays';
  if (/\bevery\s+week\b|\beach\s+week\b|\bweekly\s+at\b|\bweekly$/i.test(text)) return 'weekly';
  if (/\bevery\s+(?:single\s+)?day\b|\beveryday\b|\beach\s+day\b|\bevery\s+morning\b|\bevery\s+night\b|\bevery\s+evening\b|\bdaily(?:\s+at\b|\s*$)/i.test(text)) return 'daily';
  return null;
}

export function stripScheduleWords(text: string): string {
  return text
    .replace(
      /\b(?:every\s+weekday|each\s+weekday|on\s+weekdays|every\s+work(?:ing)?\s+day|every\s+(?:single\s+)?day|everyday|each\s+day|every\s+morning|every\s+night|every\s+evening|every\s+week|each\s+week|weekly|daily)\b/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function repeatPhrase(rule: RepeatRule): string {
  if (rule === 'weekdays') return 'every weekday';
  if (rule === 'weekly') return 'every week';
  return 'every day';
}

export function nextOccurrence(rule: RepeatRule, anchor: Date, now: Date): Date {
  const hour = anchor.getHours();
  const minute = anchor.getMinutes();
  for (let step = 0; step < 21; step += 1) {
    const candidate = addDays(now, step);
    candidate.setHours(hour, minute, 0, 0);
    if (candidate.getTime() <= now.getTime() + 30_000) continue;
    const day = candidate.getDay();
    if (rule === 'weekdays' && (day === 0 || day === 6)) continue;
    if (rule === 'weekly' && day !== anchor.getDay()) continue;
    return candidate;
  }
  const fallback = addDays(anchor, rule === 'weekly' ? 7 : 1);
  fallback.setHours(hour, minute, 0, 0);
  return fallback;
}

export function clockToday(iso: string, now: Date): Date {
  const source = new Date(iso);
  const next = new Date(now);
  if (!Number.isNaN(source.getTime())) next.setHours(source.getHours(), source.getMinutes(), 0, 0);
  if (Number.isNaN(next.getTime()) || next.getTime() <= now.getTime()) {
    const soon = addMinutes(now, 15);
    soon.setSeconds(0, 0);
    return soon;
  }
  return next;
}

export function clockToken(hour: number, minute: number, meridiem: string | null): string | null {
  let hours = hour;
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  if (!meridiem && hours >= 1 && hours <= 7) hours += 12;
  if (hours > 23 || hours < 0 || minute > 59 || minute < 0) return null;
  return `${String(hours).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const KEPT = 'arvis.kept';
const NUDGED = 'arvis.nudged';

function readDayIds(key: string, now: Date): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return [];
    const record = parsed as { day?: unknown; ids?: unknown };
    if (record.day !== dayKey(now) || !Array.isArray(record.ids)) return [];
    return record.ids.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

function writeDayIds(key: string, now: Date, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify({ day: dayKey(now), ids }));
  } catch {
    // The choice still applies until the page reloads.
  }
}

export function keptIds(now: Date): Set<string> {
  return new Set(readDayIds(KEPT, now));
}

export function rememberKept(id: string, now: Date): void {
  const ids = readDayIds(KEPT, now);
  if (!ids.includes(id)) ids.push(id);
  writeDayIds(KEPT, now, ids);
}

export function isLeftover(task: Task, now: Date): boolean {
  if (task.completed || !task.due_at) return false;
  const due = new Date(task.due_at);
  if (Number.isNaN(due.getTime())) return false;
  return dayKey(due) < dayKey(now);
}

export function listLeftovers(tasks: Task[], now: Date): Task[] {
  const kept = keptIds(now);
  return tasks.filter((task) => isLeftover(task, now) && !kept.has(task.id));
}

export function nudgeClaimed(id: string, now: Date): boolean {
  return readDayIds(NUDGED, now).includes(id);
}

export function claimNudge(id: string, now: Date): void {
  const ids = readDayIds(NUDGED, now);
  if (!ids.includes(id)) ids.push(id);
  writeDayIds(NUDGED, now, ids);
}
