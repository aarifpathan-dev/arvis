import { query } from '@anthropic-ai/claude-agent-sdk';

export interface ClaudeTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ClaudeAction {
  type: 'create' | 'complete' | 'move' | 'habit' | 'mark_habit';
  title: string;
  query: string;
  name: string;
  due_at: string | null;
  reminder_at: string | null;
  priority: 'CRITICAL' | 'HIGH' | 'ROUTINE';
  category: string;
  when: '15m' | '1h' | 'tomorrow';
}

export interface ClaudeAdvice {
  reply: string;
  actions: ClaudeAction[];
}

let sessionId: string | undefined;

function promptFor(command: string, board: string, history: ClaudeTurn[], name: string): string {
  const recent = history
    .slice(-8)
    .map((turn) => `${turn.role}: ${turn.content}`)
    .join('\n');
  return [
    'You are Sophie, the voice of A.R.V.I.S. Sound sweet, warm, and welcoming.',
    `Address the user as ${name}. One or two short sentences, because this reply is spoken aloud.`,
    'You may search the web and read files when that answers the question. Do not edit files, run commands, or delete anything.',
    'Finish with only a JSON object, no markdown:',
    '{"reply": string, "actions": Array<{"type":"create"|"complete"|"move"|"habit"|"mark_habit","title":string,"query":string,"name":string,"due_at":string|null,"reminder_at":string|null,"priority":"CRITICAL"|"HIGH"|"ROUTINE","category":string,"when":"15m"|"1h"|"tomorrow"}>} ',
    'Use actions only for missions the user asked to log, close, move, or track. Leave actions empty when you are only talking or answering from the web.',
    'Board:',
    board || 'empty',
    'Recent conversation:',
    recent || 'none',
    `User: ${command}`,
  ].join('\n');
}

function asAction(value: unknown): ClaudeAction | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const type = record.type;
  if (type !== 'create' && type !== 'complete' && type !== 'move' && type !== 'habit' && type !== 'mark_habit') return null;
  const priority = record.priority === 'CRITICAL' || record.priority === 'HIGH' || record.priority === 'ROUTINE' ? record.priority : 'ROUTINE';
  const when = record.when === '15m' || record.when === '1h' || record.when === 'tomorrow' ? record.when : 'tomorrow';
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const iso = (value: unknown) => {
    if (typeof value !== 'string' || value.trim() === '') return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  };
  return {
    type,
    title: text(record.title, 180),
    query: text(record.query, 180),
    name: text(record.name, 40),
    due_at: iso(record.due_at),
    reminder_at: iso(record.reminder_at),
    priority,
    category: text(record.category, 16).toUpperCase() || 'PERSONAL',
    when,
  };
}

function readAdvice(raw: string): ClaudeAdvice {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) {
    const reply = raw.replace(/\s+/g, ' ').trim().slice(0, 220);
    return { reply: reply || 'I am here.', actions: [] };
  }
  try {
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    if (!parsed || typeof parsed !== 'object') throw new Error('empty');
    const record = parsed as Record<string, unknown>;
    const reply = typeof record.reply === 'string' ? record.reply.replace(/\s+/g, ' ').trim().slice(0, 220) : '';
    const actions = Array.isArray(record.actions) ? record.actions.map(asAction).filter((action) => action !== null).slice(0, 4) : [];
    return { reply: reply || 'Of course. I have that for you.', actions };
  } catch {
    const reply = raw.replace(/\s+/g, ' ').trim().slice(0, 220);
    return { reply: reply || 'I am here.', actions: [] };
  }
}

async function runQuery(prompt: string, resume: string | undefined): Promise<ClaudeAdvice> {
  const stream = query({
    prompt,
    options: {
      resume,
      cwd: process.cwd(),
      permissionMode: 'dontAsk',
      allowedTools: ['WebSearch', 'WebFetch', 'Read', 'Glob', 'Grep'],
      disallowedTools: ['Bash', 'Edit', 'Write', 'NotebookEdit', 'PowerShell'],
      maxTurns: 6,
    },
  });
  const timer = setTimeout(() => stream.close(), 45_000);
  let result = '';
  try {
    for await (const message of stream) {
      if (!message || typeof message !== 'object') continue;
      const record = message as Record<string, unknown>;
      if (record.type !== 'result') continue;
      if (typeof record.session_id === 'string') sessionId = record.session_id;
      if (typeof record.result === 'string') result = record.result;
    }
  } finally {
    clearTimeout(timer);
  }
  if (!result.trim()) throw new Error('Claude returned no reply.');
  return readAdvice(result);
}

export async function askSophie(command: string, board: string, history: ClaudeTurn[], name: string): Promise<ClaudeAdvice> {
  const prompt = promptFor(command, board, history, name);
  try {
    return await runQuery(prompt, sessionId);
  } catch (error) {
    if (!sessionId) throw error;
    sessionId = undefined;
    return runQuery(prompt, undefined);
  }
}
