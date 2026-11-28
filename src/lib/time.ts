import {
  addDays,
  addHours,
  addMinutes,
  endOfDay,
  format,
  isSameDay,
  setHours,
  setMilliseconds,
  setMinutes,
  setSeconds,
  startOfDay,
} from 'date-fns';
import type { SnoozePreset } from '../types.ts';

export function stamp(date: Date, pattern: string): string {
  return format(date, pattern);
}

export function dayKey(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function toLocalISO(date: Date): string {
  const pad = (value: number) => String(Math.trunc(Math.abs(value))).padStart(2, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const hours = Math.trunc(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(hours)}:${pad(minutes)}`;
}

export function snoozeTarget(preset: SnoozePreset, now = new Date()): Date {
  if (preset === '15m') return addMinutes(now, 15);
  if (preset === '1h') return addHours(now, 1);
  return setMilliseconds(setSeconds(setMinutes(setHours(addDays(now, 1), 9), 0), 0), 0);
}

export function formatDue(iso: string | null, now: Date): string {
  if (!iso) return 'NO WINDOW';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'NO WINDOW';
  if (isSameDay(date, now)) return `TODAY ${format(date, 'HH:mm')}`;
  if (isSameDay(date, addDays(now, 1))) return `TOMORROW ${format(date, 'HH:mm')}`;
  return format(date, 'dd MMM HH:mm').toUpperCase();
}

export function formatCountdown(target: string | null, now: Date): { label: string; overdue: boolean; caption: string } {
  if (!target) return { label: 'OPEN', overdue: false, caption: 'NO WINDOW' };
  const due = new Date(target);
  if (Number.isNaN(due.getTime())) return { label: 'OPEN', overdue: false, caption: 'NO WINDOW' };
  const diff = due.getTime() - now.getTime();
  const overdue = diff < 0;
  const totalSeconds = Math.floor(Math.abs(diff) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const label = days > 0 ? `${days}d ${clock}` : clock;
  return {
    label: overdue ? `+${label}` : label,
    overdue,
    caption: overdue ? 'OVERDUE' : 'T-MINUS',
  };
}

export function lastSevenDays(now: Date): Date[] {
  const start = startOfDay(now);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index - 6));
}

export function streakCount(completions: string[], now: Date): number {
  const done = new Set(completions);
  let cursor = startOfDay(now);
  if (!done.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let count = 0;
  while (done.has(dayKey(cursor))) {
    count += 1;
    cursor = addDays(cursor, -1);
    if (count > 3650) break;
  }
  return count;
}

export function isDueByEndOfToday(iso: string, now: Date): boolean {
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() <= endOfDay(now).getTime();
}

export function confirmationFor(date: Date | null): string {
  if (!date) return `I've kept that for you. Just tell me a time whenever you're ready.`;
  return `I've got that. I'll gently remind you at ${format(date, 'HH:mm')}.`;
}
