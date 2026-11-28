import type { ReactNode } from 'react';
import type { BoardPressure } from '../lib/daycycle.ts';
import type { HoldView, Lens } from '../lib/presence.ts';
import type { LinkMode, SnoozePreset, Task, Habit } from '../types.ts';

export interface FocusSession {
  kind: 'task' | 'habit';
  id: string;
  title: string;
  endsAt: number;
}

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
  pressure: BoardPressure;
  focus: FocusSession | null;
  debrief: string | null;
  debriefAt: string;
  spokenName: string;
  lens: Lens;
  hold: HoldView | null;
  dossierId: string | null;
  weekly: string | null;
  toggleMute: () => void;
  setSpokenName: (name: string) => void;
  setLens: (lens: Lens) => void;
  openDossier: (id: string) => void;
  closeDossier: () => void;
  dismissWeekly: () => void;
  startFocus: (kind: 'task' | 'habit', id: string, minutes: number) => void;
  cancelFocus: () => void;
  dismissDebrief: () => void;
  setDebriefClock: (value: string) => void;
  announce: (message: string) => void;
  submitCommand: (command: string) => Promise<'dismiss' | 'continue'>;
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
