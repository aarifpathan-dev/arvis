import type { Priority, RepeatRule } from '../types.ts';
import { clockFrom } from './presence.ts';
import { clockToken } from './schedule.ts';

export type Revision =
  | { kind: 'undo' }
  | { kind: 'priority'; query: string; priority: Priority }
  | { kind: 'rename'; query: string; title: string }
  | { kind: 'when'; query: string; when: Date }
  | { kind: 'today'; query: string }
  | { kind: 'keep'; query: string }
  | { kind: 'drop'; query: string }
  | { kind: 'nudge'; query: string; time: string | null }
  | { kind: 'repeat'; query: string; repeat: RepeatRule };

function clean(value: string): string {
  return value.replace(/[?.!]+$/g, '').replace(/\s+/g, ' ').trim();
}

function asPriority(word: string): Priority {
  if (/critical|urgent/i.test(word)) return 'CRITICAL';
  if (/routine/i.test(word)) return 'ROUTINE';
  return 'HIGH';
}

function asRepeat(word: string): RepeatRule {
  if (/weekday/i.test(word)) return 'weekdays';
  if (/week/i.test(word)) return 'weekly';
  return 'daily';
}

export function parseRevision(command: string, now: Date): Revision | null {
  const text = clean(command);
  if (/^(?:scratch that|scratch the last one|undo(?: that)?|take that back|cancel that)$/i.test(text)) return { kind: 'undo' };

  const today = /^move\s+(.+?)\s+to\s+today$/i.exec(text);
  if (today?.[1]) return { kind: 'today', query: clean(today[1]) };

  const keep = /^keep\s+(.+)$/i.exec(text);
  if (keep?.[1]) return { kind: 'keep', query: clean(keep[1]) };

  const drop = /^drop\s+(.+)$/i.exec(text);
  if (drop?.[1]) return { kind: 'drop', query: clean(drop[1]) };

  const nudgeClear = /^(?:stop nudging|clear nudge(?:\s+for)?)\s+(.+)$/i.exec(text);
  if (nudgeClear?.[1]) return { kind: 'nudge', query: clean(nudgeClear[1]), time: null };

  const nudge = /^(?:nudge|ping)\s+(.+?)\s+at\s+(.+)$/i.exec(text);
  if (nudge?.[1] && nudge[2]) {
    const when = clockFrom(nudge[2], now);
    if (!when) return null;
    return { kind: 'nudge', query: clean(nudge[1]), time: `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}` };
  }

  const priority = /^(?:make|mark|set)\s+(.+?)\s+(?:as\s+)?(critical|urgent|high priority|high|routine|important)$/i.exec(text);
  if (priority?.[1] && priority[2]) return { kind: 'priority', query: clean(priority[1]), priority: asPriority(priority[2]) };

  const renamed = /^rename\s+(.+?)\s+to\s+(.+)$/i.exec(text);
  if (renamed?.[1] && renamed[2]) {
    const title = clean(renamed[2]);
    if (!title) return null;
    return { kind: 'rename', query: clean(renamed[1]), title: title.charAt(0).toUpperCase() + title.slice(1) };
  }

  const repeat = /^(?:repeat|make)\s+(.+?)\s+(every\s+weekday|on\s+weekdays|weekdays|every\s+day|each\s+day|daily|every\s+week|each\s+week|weekly)$/i.exec(text);
  if (repeat?.[1] && repeat[2]) return { kind: 'repeat', query: clean(repeat[1]), repeat: asRepeat(repeat[2]) };

  const when = /^(?:push|move|reschedule|shift)\s+(.+?)\s+to\s+(.+)$/i.exec(text);
  if (when?.[1] && when[2]) {
    const next = clockFrom(when[2], now);
    if (!next) return null;
    return { kind: 'when', query: clean(when[1]), when: next };
  }

  return null;
}

export function habitClock(rest: string): { name: string; nudge_at: string | null } {
  const at = /^(.*?)\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(rest.trim());
  if (!at?.[1] || !at[2]) return { name: rest.trim().replace(/\s+/g, ' ').slice(0, 40), nudge_at: null };
  const nudge = clockToken(Number(at[2]), at[3] ? Number(at[3]) : 0, at[4]?.toLowerCase() ?? null);
  return { name: at[1].trim().replace(/\s+/g, ' ').slice(0, 40), nudge_at: nudge };
}
