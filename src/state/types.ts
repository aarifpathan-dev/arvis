import type { ReactNode } from 'react';
import type { LinkMode, SnoozePreset, Task, Habit } from '../types.ts';

export interface CommandCenter {
  mode: LinkMode;
  status: string;
  nominal: boolean;
  email: string | null;
  tasks: Task[];
  habits: Habit[];
  muted: boolean;
  banner: string | null;
  alerts: Task[];
  submitting: boolean;
  toggleMute: () => void;
  announce: (message: string) => void;
  submitCommand: (command: string) => Promise<void>;
  completeTask: (id: string) => void;
  snoozeTask: (id: string, preset: SnoozePreset) => void;
  deleteTask: (id: string) => void;
  addHabit: (name: string) => Promise<void>;
  toggleHabit: (id: string, day: string) => void;
  deleteHabit: (id: string) => void;
  signOut: () => Promise<void>;
}

export interface ProviderProps {
  children: ReactNode;
}
