import { addHours, addMinutes, format, getISOWeek, getISOWeekYear } from 'date-fns';
import type { Directive, Habit, Priority, RepeatRule, Task } from '../types.ts';
import { callsign } from './callsign.ts';
import { isOverdue } from './daycycle.ts';
import { fallbackDirective, inferCategory, inferPriority } from './fallbackParser.ts';
import { activeMissions } from './tasks.ts';
import { dayKey, streakCount } from './time.ts';

export type Lens = 'ALL' | 'TODAY' | 'UPCOMING' | 'COMPLETED' | 'LATE';

export type Pending =
  | { kind: 'time'; title: string; priority: Priority; category: string; repeat: RepeatRule | null }
  | { kind: 'clash'; draft: Directive; suggested: string; other: string }
  | { kind: 'plan'; lines: PlanLine[] };

export interface HoldView {
  kind: 'plan' | 'clash' | 'time';
  speech: string;
  lines: PlanLine[];
}

export interface PlanLine {
  title: string;
  due_at: string;
  priority: Priority;
  category: string;
}

const ROUTINE = 'arvis.routine';
const WEEK = 'arvis.weekcard';
const WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

export function clockLabel(date: Date): string {
  return format(date, 'HH:mm');
}

export function isYes(text: string): boolean {
  return /^(?:yes|yeah|yep|do it|approve|confirm|go ahead|save it|log it)[.! ]*$/i.test(text.trim());
}

export function isNo(text: string): boolean {
  return /^(?:no|nope|don'?t|cancel|leave it|stop)[.! ]*$/i.test(text.trim());
}

export function wantsReminder(text: string): boolean {
  return /\b(?:remind|reminder|alarm|ping me|set a timer)\b/i.test(text);
}

export function shouldLog(text: string): boolean {
  return /\b(remind|reminder|add|create|log|schedule|remember|note|todo|task|buy|call|email|pay|need to|have to|don'?t forget)\b/i.test(text);
}

export function namedAs(text: string): string | null {
  const match = /^(?:call me|address me as|my name is)\s+(.+)$/i.exec(text.trim());
  return match?.[1] ? match[1].replace(/[?.!]+$/g, '').trim() : null;
}

export function planScope(text: string): 'evening' | 'day' | 'tomorrow' | null {
  const match = /\bplan my (evening|night|day|tomorrow)\b/i.exec(text);
  if (!match?.[1]) return null;
  if (/tomorrow/i.test(match[1])) return 'tomorrow';
  if (/day/i.test(match[1])) return 'day';
  return 'evening';
}

export function screenOrder(text: string): 'matrix' | 'late' | 'clear' | 'all' | 'today' | null {
  if (/show (?:me )?the matrix|open (?:the )?(?:habits|protocols)|show (?:the )?protocols/i.test(text)) return 'matrix';
  if (/only (?:what(?:'s| is) )?late|show (?:the )?(?:overdue|threats?)|threat board/i.test(text)) return 'late';
  if (/clear the board|close (?:the )?(?:file|dossier)|dismiss (?:the )?(?:file|view)/i.test(text)) return 'clear';
  if (/show (?:me )?(?:the )?queue|show everything|show all/i.test(text)) return 'all';
  if (/show today|today'?s board/i.test(text)) return 'today';
  return null;
}

export function pullQuery(text: string): string | null {
  const match = /^(?:pull up|open|brief me on|show me)\s+(.+)$/i.exec(text.trim());
  if (!match?.[1]) return null;
  const query = match[1].replace(/[?.!]+$/g, '').trim();
  if (/^(?:the )?(?:matrix|queue|board|habits|protocols)$/i.test(query)) return null;
  return query;
}

function wordClock(text: string): string {
  return text.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi, (word) => {
    const hour = WORDS[word.toLowerCase()];
    return hour ? String(hour) : word;
  });
}

export function clockFrom(text: string, now: Date): Date | null {
  const spoken = wordClock(text.trim());
  const probe = /\b(?:at|around)\b/i.test(spoken) ? spoken : `at ${spoken}`;
  const due = fallbackDirective(probe, now).due_at;
  return due ? new Date(due) : null;
}

export function clashSpeech(other: string, suggested: Date): string {
  return `That sits a little close to ${other}, ${callsign()}. I can tuck it in at ${format(suggested, 'HH:mm')} if you'd like.`;
}

export function findClash(tasks: Task[], dueIso: string): { other: Task; suggested: Date } | null {
  const due = new Date(dueIso).getTime();
  if (Number.isNaN(due)) return null;
  const other = tasks.find((task) => {
    if (task.completed || !task.due_at) return false;
    return Math.abs(new Date(task.due_at).getTime() - due) <= 45 * 60 * 1000;
  });
  if (!other?.due_at) return null;
  return { other, suggested: addHours(new Date(other.due_at), 1) };
}

function routineKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .split(' ')
    .filter((word) => word.length > 2)
    .slice(0, 3)
    .join(' ');
}

function readRoutine(): Record<string, { hour: number; n: number; title: string }> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(ROUTINE) ?? '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, { hour: number; n: number; title: string }>;
  } catch {
    return {};
  }
}

export function noteCompletion(title: string, when: Date): void {
  const key = routineKey(title);
  if (!key) return;
  const book = readRoutine();
  const current = book[key];
  const hour = when.getHours();
  book[key] = current
    ? { hour: Math.round((current.hour * current.n + hour) / (current.n + 1)), n: current.n + 1, title }
    : { hour, n: 1, title };
  try {
    localStorage.setItem(ROUTINE, JSON.stringify(book));
  } catch {
    // The pattern still updates next time storage is available.
  }
}

export function usualLine(tasks: Task[], now: Date): string | null {
  const book = readRoutine();
  const hit = tasks
    .filter((task) => !task.completed)
    .map((task) => ({ task, pattern: book[routineKey(task.title)] }))
    .find((item) => item.pattern && item.pattern.n >= 3);
  if (!hit?.pattern) return null;
  if (now.getHours() < hit.pattern.hour && !isOverdue(hit.task, now)) return null;
  const hour = String(hit.pattern.hour).padStart(2, '0');
  return `You usually take care of ${hit.task.title} around ${hour}:00, ${callsign()}. It's still here whenever you're ready.`;
}

function slotStart(now: Date, scope: 'evening' | 'day' | 'tomorrow'): Date {
  if (scope === 'tomorrow') {
    const next = addHours(now, 24);
    next.setHours(9, 0, 0, 0);
    return next;
  }
  const start = new Date(now);
  if (scope === 'evening') start.setHours(Math.max(18, now.getHours()), 0, 0, 0);
  else start.setHours(Math.max(9, now.getHours()), 0, 0, 0);
  if (start.getTime() <= now.getTime()) return addHours(start, 1);
  return start;
}

export function draftPlan(tasks: Task[], habits: Habit[], now: Date, scope: 'evening' | 'day' | 'tomorrow'): PlanLine[] {
  const pool: Array<{ title: string; priority: Priority; category: string }> = [];
  for (const task of activeMissions(tasks)) {
    pool.push({ title: task.title, priority: task.priority, category: task.category });
  }
  if (pool.length < 3) {
    const today = dayKey(now);
    for (const habit of habits) {
      if (habit.completions.includes(today)) continue;
      pool.push({ title: `${habit.name} protocol`, priority: 'ROUTINE', category: 'HEALTH' });
      if (pool.length === 3) break;
    }
  }
  const start = slotStart(now, scope);
  return pool.slice(0, 3).map((item, index) => {
    const due = addMinutes(start, index * 60);
    return { ...item, due_at: due.toISOString() };
  });
}

export function planSpeech(lines: PlanLine[], scope: 'evening' | 'day' | 'tomorrow'): string {
  const name = callsign();
  if (lines.length === 0) return `You're all clear, ${name}. There's nothing I need to plan.`;
  const spoken = lines.map((line, index) => `${index + 1}, ${line.title} at ${format(new Date(line.due_at), 'HH:mm')}`).join('. ');
  return `I have a gentle plan for the ${scope}, ${name}. ${spoken}. Say do it, and I'll save them for you.`;
}

export function dossierLine(task: Task, now: Date): string {
  const name = callsign();
  const late = isOverdue(task, now);
  const touched = format(new Date(task.updated_at), 'HH:mm');
  const next = late
    ? `It's running a little late. You can close it, or I can move it an hour.`
    : task.due_at
      ? `It's set for ${format(new Date(task.due_at), 'HH:mm')}.`
      : `It doesn't have a time yet. Tell me when, and I'll hold it.`;
  return `${task.title}, ${name}. ${late ? 'This one could use a little care.' : 'This one is still with you.'} You last touched it at ${touched}. ${next}`;
}

export function directiveFrom(title: string, due: Date | null, source: string): Directive {
  const iso = due ? due.toISOString() : null;
  return {
    title,
    due_at: iso,
    reminder_at: iso,
    priority: inferPriority(source),
    category: inferCategory(title),
    jarvis_reply: '',
    repeat: null,
  };
}

export function weekStamp(now: Date): string {
  return `${getISOWeekYear(now)}-W${getISOWeek(now)}`;
}

export function weeklyDue(now: Date): boolean {
  if (now.getDay() !== 0 || now.getHours() < 18 || isQuiet(now)) return false;
  try {
    return localStorage.getItem(WEEK) !== weekStamp(now);
  } catch {
    return false;
  }
}

export function markWeekly(now: Date): void {
  try {
    localStorage.setItem(WEEK, weekStamp(now));
  } catch {
    // The card can still close for this view.
  }
}

export function weeklyCopy(tasks: Task[], habits: Habit[], now: Date): string {
  const name = callsign();
  const start = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const closed = tasks.filter((task) => task.completed_at && new Date(task.completed_at).getTime() >= start);
  const hours = new Map<number, number>();
  for (const task of closed) {
    if (!task.completed_at) continue;
    const hour = new Date(task.completed_at).getHours();
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }
  const peak = [...hours.entries()].sort((a, b) => b[1] - a[1])[0];
  const today = dayKey(now);
  const yesterday = dayKey(addHours(now, -24));
  const fragile = habits
    .map((habit) => ({ habit, streak: streakCount(habit.completions, now) }))
    .filter((item) => item.streak > 0 && (!item.habit.completions.includes(today) || !item.habit.completions.includes(yesterday)))
    .sort((a, b) => b.streak - a.streak)[0];
  const peakLine = peak ? `You tend to finish things around ${String(peak[0]).padStart(2, '0')}:00.` : `There's no favorite hour yet, and that's fine.`;
  const streakLine = fragile ? `${fragile.habit.name} has a lovely ${fragile.streak} day streak. A small check today would keep it.` : `Your streaks are holding nicely.`;
  return `Hello ${name}. Here's your week. You closed ${closed.length} things. ${peakLine} ${streakLine}`;
}

function isQuiet(now: Date): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes >= 23 * 60 || minutes < 7 * 60;
}
