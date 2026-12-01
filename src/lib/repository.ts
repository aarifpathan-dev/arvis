import type { Habit, Priority, RepeatRule, Task } from '../types.ts';
import { buildSeedHabits, buildSeedTasks } from './seed.ts';
import { supabase } from './supabase.ts';

const TASKS_KEY = 'arvis.tasks.v1';
const HABITS_KEY = 'arvis.habits.v1';
const SEEDED_KEY = 'arvis.seeded.v1';

export interface Repository {
  listTasks: () => Promise<Task[]>;
  saveTask: (task: Task) => Promise<void>;
  removeTask: (id: string) => Promise<void>;
  listHabits: () => Promise<Habit[]>;
  saveHabit: (habit: Habit) => Promise<void>;
  removeHabit: (id: string) => Promise<void>;
}

function asRepeat(value: unknown): RepeatRule | null {
  return value === 'daily' || value === 'weekdays' || value === 'weekly' ? value : null;
}

function asNudge(value: unknown): string | null {
  return typeof value === 'string' && /^\d{2}:\d{2}$/.test(value) ? value : null;
}

export function hydrateTask(task: Task): Task {
  return { ...task, repeat: asRepeat(task.repeat), priority: task.priority === 'CRITICAL' || task.priority === 'HIGH' || task.priority === 'ROUTINE' ? task.priority : 'ROUTINE' };
}

export function hydrateHabit(habit: Habit): Habit {
  return {
    ...habit,
    completions: Array.isArray(habit.completions) ? habit.completions : [],
    nudge_at: asNudge(habit.nudge_at),
  };
}

function readList<T>(key: string): T[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
  localStorage.setItem(SEEDED_KEY, '1');
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((entry) => entry.id === item.id);
  if (index === -1) return [item, ...items];
  return items.map((entry) => (entry.id === item.id ? item : entry));
}

export function loadLocalBoard(): { tasks: Task[]; habits: Habit[] } {
  try {
    const tasks = readList<Task>(TASKS_KEY);
    const habits = readList<Habit>(HABITS_KEY);
    if (tasks || habits || localStorage.getItem(SEEDED_KEY) === '1') {
      return { tasks: (tasks ?? []).map(hydrateTask), habits: (habits ?? []).map(hydrateHabit) };
    }
    const seeded = { tasks: buildSeedTasks(), habits: buildSeedHabits() };
    writeJson(TASKS_KEY, seeded.tasks);
    writeJson(HABITS_KEY, seeded.habits);
    return seeded;
  } catch {
    return { tasks: [], habits: [] };
  }
}

export const localRepository: Repository = {
  async listTasks() {
    return loadLocalBoard().tasks.map(hydrateTask);
  },
  async saveTask(task) {
    writeJson(TASKS_KEY, upsert(readList<Task>(TASKS_KEY) ?? [], task));
  },
  async removeTask(id) {
    writeJson(TASKS_KEY, (readList<Task>(TASKS_KEY) ?? []).filter((task) => task.id !== id));
  },
  async listHabits() {
    return loadLocalBoard().habits.map(hydrateHabit);
  },
  async saveHabit(habit) {
    writeJson(HABITS_KEY, upsert(readList<Habit>(HABITS_KEY) ?? [], habit));
  },
  async removeHabit(id) {
    writeJson(HABITS_KEY, (readList<Habit>(HABITS_KEY) ?? []).filter((habit) => habit.id !== id));
  },
};

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

function asPriority(value: unknown): Priority {
  return value === 'CRITICAL' || value === 'HIGH' || value === 'ROUTINE' ? value : 'ROUTINE';
}

function mapTask(row: Record<string, unknown>): Task {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    title: String(row.title),
    due_at: row.due_at ? String(row.due_at) : null,
    reminder_at: row.reminder_at ? String(row.reminder_at) : null,
    priority: asPriority(row.priority),
    category: String(row.category ?? 'PERSONAL'),
    completed: Boolean(row.completed),
    completed_at: row.completed_at ? String(row.completed_at) : null,
    repeat: asRepeat(row.repeat),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at ?? row.created_at),
  };
}

function mapHabit(row: Record<string, unknown>): Habit {
  const completions = Array.isArray(row.completions) ? row.completions.map(String) : [];
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.name),
    completions,
    nudge_at: asNudge(row.nudge_at),
    created_at: String(row.created_at),
  };
}

export const cloudRepository: Repository = {
  async listTasks() {
    const { data, error } = await client().from('tasks').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapTask(row as Record<string, unknown>));
  },
  async saveTask(task) {
    const { error } = await client().from('tasks').upsert(task);
    if (error) throw new Error(error.message);
  },
  async removeTask(id) {
    const { error } = await client().from('tasks').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },
  async listHabits() {
    const { data, error } = await client().from('habits').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => mapHabit(row as Record<string, unknown>));
  },
  async saveHabit(habit) {
    const { error } = await client().from('habits').upsert(habit);
    if (error) throw new Error(error.message);
  },
  async removeHabit(id) {
    const { error } = await client().from('habits').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },
};

export function getRepository(): Repository {
  return supabase ? cloudRepository : localRepository;
}

export async function migrateLocalToCloud(userId: string): Promise<void> {
  const flag = `arvis.migrated.${userId}`;
  if (localStorage.getItem(flag) === '1') return;
  const tasks = readList<Task>(TASKS_KEY);
  const habits = readList<Habit>(HABITS_KEY);
  if (!tasks?.length && !habits?.length) {
    localStorage.setItem(flag, '1');
    return;
  }
  const remoteTasks = await cloudRepository.listTasks();
  const remoteHabits = await cloudRepository.listHabits();
  if (remoteTasks.length === 0) {
    for (const task of tasks ?? []) {
      await cloudRepository.saveTask({ ...task, user_id: userId });
    }
  }
  if (remoteHabits.length === 0) {
    for (const habit of habits ?? []) {
      await cloudRepository.saveHabit({ ...habit, user_id: userId });
    }
  }
  localStorage.setItem(flag, '1');
}
