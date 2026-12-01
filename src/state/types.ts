import type { ReactNode } from 'react';
import type { BoardPressure } from '../lib/daycycle.ts';
import type { HoldView, Lens } from '../lib/presence.ts';
import type { LinkMode, Priority, RepeatRule, SnoozePreset, Task, Habit } from '../types.ts';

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
  editingId: string | null;
  leftovers: Task[];
  leftoverOpen: boolean;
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
  reviseTask: (id: string, patch: { title?: string; due_at?: string | null; reminder_at?: string | null; priority?: Priority; repeat?: RepeatRule | null }) => void;
  editTask: (id: string) => void;
  closeEditor: () => void;
  settleLeftover: (id: string, action: 'keep' | 'today' | 'drop') => void;
  dismissLeftovers: () => void;
  setHabitNudge: (id: string, nudgeAt: string | null) => void;
  addHabit: (name: string) => Promise<void>;
  toggleHabit: (id: string, day: string) => void;
  deleteHabit: (id: string) => void;
  signOut: () => Promise<void>;
}

export interface ProviderProps {
  children: ReactNode;
}
