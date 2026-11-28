import type { Directive, InterpretResult, Priority } from '../types.ts';
import { fallbackDirective, inferCategory } from './fallbackParser.ts';
import { confirmationFor, toLocalISO } from './time.ts';

const PRIORITIES: readonly Priority[] = ['CRITICAL', 'HIGH', 'ROUTINE'];

function configured(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.includes('your-') && !trimmed.includes('your_');
}

export function groqConfigured(): boolean {
  return configured(import.meta.env.VITE_GROQ_API_KEY);
}

function systemPrompt(now: Date): string {
  return [
    'You are A.R.V.I.S., a tactical personal aide. Parse the user command into one task.',
    `Current local datetime: ${toLocalISO(now)}.`,
    `Current UTC datetime: ${now.toISOString()}.`,
    'Return strict JSON only with this shape:',
    '{"title": string, "due_at": string | null, "reminder_at": string | null, "priority": "CRITICAL" | "HIGH" | "ROUTINE", "category": string, "jarvis_reply": string}',
    'Rules:',
    '- Resolve today, tomorrow, weekdays, and "in N minutes/hours" against the local datetime.',
    '- "in 5 minutes", "in 2 hours", and "at 6 PM" must set both due_at and reminder_at. Never leave them null when the command contains a delay or a clock time.',
    '- When only a day is present, use 09:00 local.',
    '- When no time is present, set both due_at and reminder_at to null.',
    '- priority is CRITICAL for urgent, asap, critical, or immediately. HIGH for important. Otherwise ROUTINE.',
    '- category is a short uppercase label such as OPS, WORK, HEALTH, LIFE, or PERSONAL.',
    '- title is the action only, without a remind-me preamble.',
    '- jarvis_reply is one short confirmation addressing the user as "Sir". If a time exists, mention it as 24-hour HH:mm and say the reminder is armed.',
  ].join('\n');
}

function asIso(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function asPriority(value: unknown): Priority {
  if (typeof value !== 'string') return 'ROUTINE';
  const normalized = value.toUpperCase();
  return PRIORITIES.find((priority) => priority === normalized) ?? 'ROUTINE';
}

function tidy(value: string, max: number): string {
  const text = value.replace(/\s+/g, ' ').trim().slice(0, max);
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function readContent(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const message = (choices[0] as { message?: { content?: unknown } }).message;
  return typeof message?.content === 'string' ? message.content : '';
}

function parseJson(content: string): unknown {
  const trimmed = content.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(trimmed) as unknown;
}

function coerce(value: unknown): Directive {
  if (!value || typeof value !== 'object') throw new Error('Groq returned an empty directive.');
  const record = value as Record<string, unknown>;
  const title = typeof record.title === 'string' ? tidy(record.title, 180) : '';
  if (!title) throw new Error('Groq returned no title.');
  const due = asIso(record.due_at);
  const reminder = asIso(record.reminder_at) ?? due;
  const categorySource = typeof record.category === 'string' ? record.category : '';
  const category = categorySource.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 16) || inferCategory(title);
  const reply = typeof record.jarvis_reply === 'string' ? record.jarvis_reply.replace(/\s+/g, ' ').trim().slice(0, 180) : '';
  return {
    title,
    due_at: due,
    reminder_at: reminder,
    priority: asPriority(record.priority),
    category,
    jarvis_reply: reply || confirmationFor(due ? new Date(due) : null),
  };
}

async function groqDirective(command: string, now: Date): Promise<Directive> {
  const key = import.meta.env.VITE_GROQ_API_KEY?.trim() ?? '';
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.1,
      max_tokens: 400,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt(now) },
        { role: 'user', content: command },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Groq responded ${response.status}.`);
  const payload: unknown = await response.json();
  return coerce(parseJson(readContent(payload)));
}

export async function interpretCommand(command: string, now = new Date()): Promise<InterpretResult> {
  const trimmed = command.trim();
  const habit = /^(?:habit|track|protocol)\s*[:-]?\s+(.+)$/i.exec(trimmed);
  if (habit?.[1]) {
    const name = habit[1].trim().replace(/\s+/g, ' ').slice(0, 40);
    if (name) {
      return {
        kind: 'habit',
        name,
        jarvis_reply: `Protocol online, Sir. ${name} added to the daily matrix.`,
      };
    }
  }

  if (!groqConfigured()) {
    return { kind: 'task', directive: fallbackDirective(trimmed, now), source: 'fallback', degraded: false };
  }

  try {
    const directive = await groqDirective(trimmed, now);
    const timed = fallbackDirective(trimmed, now);
    if (timed.due_at && !directive.due_at) {
      directive.due_at = timed.due_at;
      directive.reminder_at = timed.reminder_at;
      directive.jarvis_reply = timed.jarvis_reply;
    }
    return { kind: 'task', directive, source: 'groq', degraded: false };
  } catch {
    return { kind: 'task', directive: fallbackDirective(trimmed, now), source: 'fallback', degraded: true };
  }
}
