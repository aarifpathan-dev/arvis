export type Priority = 'CRITICAL' | 'HIGH' | 'ROUTINE';

export type TaskFilter = 'ALL' | 'TODAY' | 'UPCOMING' | 'COMPLETED';

export type SnoozePreset = '15m' | '1h' | 'tomorrow';

export type LinkMode = 'local' | 'cloud';

export type ParseSource = 'groq' | 'fallback';

export interface Directive {
  title: string;
  due_at: string | null;
  reminder_at: string | null;
  priority: Priority;
  category: string;
  jarvis_reply: string;
}

export type InterpretResult =
  | { kind: 'task'; directive: Directive; source: ParseSource; degraded: boolean }
  | { kind: 'habit'; name: string; jarvis_reply: string };

export interface Task {
  id: string;
  user_id: string;
  title: string;
  due_at: string | null;
  reminder_at: string | null;
  priority: Priority;
  category: string;
  completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  completions: string[];
  created_at: string;
}
