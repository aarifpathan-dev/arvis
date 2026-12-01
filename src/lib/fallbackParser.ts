import { addDays, addHours, addMinutes, startOfDay } from 'date-fns';
import type { Directive, Priority, RepeatRule } from '../types.ts';
import { inferRepeat, repeatPhrase, stripScheduleWords } from './schedule.ts';
import { confirmationFor, stamp } from './time.ts';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

const LEAD =
  /^(?:please\s+)?(?:remind me to|remind me|reminder to|remember to|add(?: a)? task(?: to)?|schedule|note to|i need to|i have to|i should|don't forget to|do not forget to|set a reminder to)\s+/i;

const PRIORITY_EDGE = /(?:critical|urgent|asap|immediately|high priority|important)/i;

export function inferPriority(input: string): Priority {
  if (/\b(?:critical|urgent|asap|immediately)\b/i.test(input)) return 'CRITICAL';
  if (/\b(?:important|high(?:\s+priority)?)\b/i.test(input)) return 'HIGH';
  return 'ROUTINE';
}

export function inferCategory(title: string): string {
  const text = title.toLowerCase();
  if (/(server|deploy|bug|code|log|build|api|uplink)/.test(text)) return 'OPS';
  if (/(meet|email|call|client|standup|review|ship)/.test(text)) return 'WORK';
  if (/(gym|run|workout|health|meditat|water|hydrat|sleep|strength)/.test(text)) return 'HEALTH';
  if (/(buy|grocery|pay|bill|rent)/.test(text)) return 'LIFE';
  return 'PERSONAL';
}

function tidyTitle(input: string): string {
  let text = input.replace(LEAD, '');
  let previous = '';
  while (text !== previous) {
    previous = text;
    text = text
      .replace(new RegExp(`^${PRIORITY_EDGE.source}\\b[:\\s,-]*`, 'i'), '')
      .replace(new RegExp(`[:\\s,-]*\\b${PRIORITY_EDGE.source}$`, 'i'), '')
      .trim();
  }
  text = text.replace(/^(?:to|that i)\s+/i, '').replace(/^[\s,.:;-]+/, '').replace(/[\s,.:;-]+$/, '').replace(/\s{2,}/g, ' ').trim();
  if (!text) return 'Untitled directive';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function atClock(base: Date, hour: number, minute: number, meridiem: string | null): Date | null {
  let hours = hour;
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  if (!meridiem && hours >= 1 && hours <= 7) hours += 12;
  if (hours > 23 || hours < 0 || minute > 59 || minute < 0) return null;
  const date = new Date(base);
  date.setHours(hours, minute, 0, 0);
  return date;
}

function defaultDayTime(base: Date, now: Date): Date {
  const morning = atClock(base, 9, 0, 'am') ?? base;
  if (morning.getTime() > now.getTime()) return morning;
  const evening = atClock(base, 18, 0, null);
  if (evening && evening.getTime() > now.getTime()) return evening;
  return addDays(morning, 1);
}

interface Hit {
  date: Date | null;
  match: RegExpMatchArray;
}

function findWhen(input: string, now: Date): Hit | null {
  const relative = /\bin\s+(\d+)\s*(minutes?|mins?|hours?|hrs?|days?)\b/i.exec(input);
  if (relative) {
    const amount = Number(relative[1]);
    const unit = relative[2]?.toLowerCase() ?? '';
    const date = unit.startsWith('min')
      ? addMinutes(now, amount)
      : unit.startsWith('hour') || unit.startsWith('hr')
        ? addHours(now, amount)
        : addDays(now, amount);
    return { date, match: relative };
  }

  const dayWord = /\b(today|tomorrow|tonight)\b(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i.exec(input);
  if (dayWord) {
    const word = dayWord[1]?.toLowerCase() ?? 'today';
    const base = word === 'tomorrow' ? addDays(now, 1) : new Date(now);
    if (!dayWord[2]) {
      if (word === 'tonight') {
        let date = atClock(base, 21, 0, null);
        if (date && date.getTime() <= now.getTime()) date = addDays(date, 1);
        return { date, match: dayWord };
      }
      return { date: word === 'tomorrow' ? atClock(base, 9, 0, 'am') : defaultDayTime(base, now), match: dayWord };
    }
    let date = atClock(base, Number(dayWord[2]), dayWord[3] ? Number(dayWord[3]) : 0, dayWord[4]?.toLowerCase() ?? null);
    if (date && word !== 'tomorrow' && date.getTime() <= now.getTime()) date = addDays(date, 1);
    return { date, match: dayWord };
  }

  const weekday =
    /\b(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i.exec(
      input,
    );
  if (weekday?.[2]) {
    const forceNext = Boolean(weekday[1]);
    const index = WEEKDAYS.indexOf(weekday[2].toLowerCase() as (typeof WEEKDAYS)[number]);
    let delta = (index - now.getDay() + 7) % 7;
    if (delta === 0 && forceNext) delta = 7;
    const base = delta === 0 ? new Date(now) : addDays(startOfDay(now), delta);
    if (!weekday[3]) {
      return { date: delta === 0 ? defaultDayTime(base, now) : atClock(base, 9, 0, 'am'), match: weekday };
    }
    let date = atClock(base, Number(weekday[3]), weekday[4] ? Number(weekday[4]) : 0, weekday[5]?.toLowerCase() ?? null);
    if (date && delta === 0 && date.getTime() <= now.getTime()) date = addDays(date, 1);
    return { date, match: weekday };
  }

  const clock = /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(input);
  if (clock?.[1]) {
    let date = atClock(new Date(now), Number(clock[1]), clock[2] ? Number(clock[2]) : 0, clock[3]?.toLowerCase() ?? null);
    if (date && date.getTime() <= now.getTime()) date = addDays(date, 1);
    return { date, match: clock };
  }

  return null;
}

function cut(input: string, match: RegExpMatchArray): string {
  const start = match.index ?? 0;
  return `${input.slice(0, start)} ${input.slice(start + match[0].length)}`.replace(/\s+/g, ' ').trim();
}

function impliedRepeatTime(command: string, now: Date, rule: RepeatRule): Date | null {
  let hour = 8;
  if (/\bevery\s+night\b/i.test(command)) hour = 21;
  else if (/\bevery\s+evening\b/i.test(command)) hour = 18;
  let date = atClock(new Date(now), hour, 0, null);
  if (!date) return null;
  if (date.getTime() <= now.getTime()) date = addDays(date, 1);
  if (rule === 'weekdays') {
    while (date.getDay() === 0 || date.getDay() === 6) date = addDays(date, 1);
  }
  return date;
}

export function fallbackDirective(command: string, now: Date): Directive {
  const repeat = inferRepeat(command);
  const when = findWhen(command, now);
  let date = when?.date ?? (repeat ? impliedRepeatTime(command, now, repeat) : null);
  if (date && repeat === 'weekdays') {
    while (date.getDay() === 0 || date.getDay() === 6) date = addDays(date, 1);
  }
  const title = tidyTitle(stripScheduleWords(when ? cut(command, when.match) : command));
  const iso = date ? date.toISOString() : null;
  const reply = repeat && date ? `I'll remind you ${repeatPhrase(repeat)} at ${stamp(date, 'HH:mm')}.` : confirmationFor(date);
  return {
    title,
    due_at: iso,
    reminder_at: iso,
    priority: inferPriority(command),
    category: inferCategory(title),
    jarvis_reply: reply,
    repeat,
  };
}
