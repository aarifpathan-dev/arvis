import type { Habit, Priority, Task } from '../types.ts';
import { callsign } from './callsign.ts';
import { activeMissions } from './tasks.ts';
import { isOverdue } from './daycycle.ts';
import { streakCount } from './time.ts';

export interface AideTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AideAction {
  type: 'create' | 'complete' | 'move' | 'habit' | 'mark_habit';
  title: string;
  query: string;
  name: string;
  due_at: string | null;
  reminder_at: string | null;
  priority: Priority;
  category: string;
  when: '15m' | '1h' | 'tomorrow';
}

export function isDismiss(text: string): boolean {
  return /^(?:that(?:'s| is| will be) all|that will be all|stand down|dismiss(?:ed)?|goodbye|good night|never mind)[.! ]*$/i.test(text.trim());
}

export function localAside(text: string, tasks: Task[], now: Date): string | null {
  const line = text.trim();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = callsign();
  if (/how are you|you there|are you (?:online|with me)|status of yourself/i.test(line)) {
    return `I'm right here, ${name}. It's lovely to hear you.`;
  }
  if (/who are you|what(?:'s| is) your name/i.test(line)) return `I'm Sophie, ${name}. I'll look after the day with you.`;
  if (/what can you do|^help\b/i.test(line)) return `Anything you need, ${name}. I can remember something, move it, close it, or tell you how the day looks.`;
  if (/^thank(?:s| you)\b/i.test(line)) return `You're very welcome, ${name}. I'm here if you need me.`;
  if (/good (?:morning|evening|afternoon|night)/i.test(line)) {
    const open = tasks.filter((task) => !task.completed).length;
    const late = tasks.filter((task) => isOverdue(task, now)).length;
    return `${greeting}, ${name}. Welcome back. ${open} things are waiting${late > 0 ? `, and ${late} could use a little attention` : ''}.`;
  }
  return null;
}

export function boardContext(tasks: Task[], habits: Habit[], now: Date): string {
  const missions = activeMissions(tasks).map((task, index) => {
    const due = task.due_at ? new Date(task.due_at).toLocaleString() : 'no time';
    return `${index + 1}. ${task.priority} ${task.title} (${due})`;
  });
  const protocols = habits.map((habit) => `${habit.name}, streak ${streakCount(habit.completions, now)}`);
  return [`Open missions:`, missions.join('\n') || 'none', `Protocols:`, protocols.join('\n') || 'none'].join('\n');
}

export function resolveTask(tasks: Task[], query: string, lastId: string | null): Task | undefined {
  const needle = query.trim().toLowerCase();
  if (/^(it|that|this|that one|this one)$/.test(needle) && lastId) {
    return tasks.find((task) => task.id === lastId && !task.completed);
  }
  if (/^(the )?first( one)?$|top mission/.test(needle)) return activeMissions(tasks)[0];
  const open = tasks.filter((task) => !task.completed);
  return (
    open.find((task) => task.title.toLowerCase() === needle) ??
    open.find((task) => task.title.toLowerCase().includes(needle) || needle.includes(task.title.toLowerCase()))
  );
}
