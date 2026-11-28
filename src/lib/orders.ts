import type { Habit, Task } from '../types.ts';

export type Order =
  | { kind: 'status' }
  | { kind: 'move'; query: string }
  | { kind: 'finish'; query: string }
  | { kind: 'streak'; query: string }
  | { kind: 'chain'; clauses: string[] }
  | { kind: 'directive' };

function clean(value: string): string {
  return value.replace(/[?.!]+$/g, '').replace(/\s+/g, ' ').trim();
}

export function parseOrder(command: string): Order {
  const text = command.trim();
  if (/what(?:'s| is) left|status report|morning brief|how is (?:the |my )?board/i.test(text)) return { kind: 'status' };
  const streak = /how long is (?:my |the )?(.+?) streak/i.exec(text);
  if (streak?.[1]) return { kind: 'streak', query: clean(streak[1]) };
  const finish = /^(?:i )?(?:finished|completed|did|done with|mark)\s+(.+)$/i.exec(text);
  if (finish?.[1]) return { kind: 'finish', query: clean(finish[1]) };
  const move = /^move\s+(.+?)\s+to\s+tomorrow$/i.exec(text);
  if (move?.[1]) return { kind: 'move', query: clean(move[1]) };
  const clauses = text.split(/\s+then\s+/i).map((part) => clean(part)).filter((part) => part.length > 0);
  if (clauses.length >= 2) return { kind: 'chain', clauses };
  return { kind: 'directive' };
}

export function matchTask(tasks: Task[], query: string): Task | undefined {
  const needle = query.toLowerCase();
  const open = tasks.filter((task) => !task.completed);
  return (
    open.find((task) => task.title.toLowerCase() === needle) ??
    open.find((task) => task.title.toLowerCase().includes(needle) || needle.includes(task.title.toLowerCase()))
  );
}

export function matchHabit(habits: Habit[], query: string): Habit | undefined {
  const needle = query.toLowerCase();
  return (
    habits.find((habit) => habit.name.toLowerCase() === needle) ??
    habits.find((habit) => habit.name.toLowerCase().includes(needle) || needle.includes(habit.name.toLowerCase()))
  );
}
