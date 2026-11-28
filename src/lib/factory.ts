import type { Directive, Habit, Task } from '../types.ts';

export function createTask(userId: string, directive: Directive): Task {
  const timestamp = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    user_id: userId,
    title: directive.title,
    due_at: directive.due_at,
    reminder_at: directive.reminder_at,
    priority: directive.priority,
    category: directive.category,
    completed: false,
    completed_at: null,
    created_at: timestamp,
    updated_at: timestamp,
  };
}

export function createHabit(userId: string, name: string): Habit {
  return {
    id: crypto.randomUUID(),
    user_id: userId,
    name,
    completions: [],
    created_at: new Date().toISOString(),
  };
}
