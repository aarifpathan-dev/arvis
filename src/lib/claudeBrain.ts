import type { AideAction, AideTurn } from './dialogue.ts';

export interface ClaudeAdvice {
  reply: string;
  actions: AideAction[];
}

let unavailable = false;

export async function claudeAdvise(command: string, board: string, history: AideTurn[], name: string): Promise<ClaudeAdvice> {
  if (unavailable) throw new Error('Claude Code is not available in this session.');
  const response = await fetch('/api/claude', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(50_000),
    body: JSON.stringify({ command, board, history: history.slice(-8), name }),
  });
  if (response.status === 503) {
    unavailable = true;
    throw new Error('Claude Code is not available in this session.');
  }
  if (!response.ok) throw new Error('Claude could not answer.');
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object') throw new Error('Claude returned an empty reply.');
  const record = payload as { reply?: unknown; actions?: unknown };
  const reply = typeof record.reply === 'string' ? record.reply : '';
  const actions = Array.isArray(record.actions) ? (record.actions as AideAction[]) : [];
  if (!reply) throw new Error('Claude returned an empty reply.');
  return { reply, actions };
}
