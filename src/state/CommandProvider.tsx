import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthGate } from '../components/AuthGate.tsx';
import { BootScreen } from '../components/BootScreen.tsx';
import { useReminders } from '../hooks/useReminders.ts';
import { playChime, unlockAudio } from '../lib/audio.ts';
import { boardPressure, claimMorning, debriefClock, debriefCopy, debriefDue, isOverdue, isQuiet, markDebriefed, morningBrief, saveDebriefClock } from '../lib/daycycle.ts';
import { matchHabit, matchTask, parseOrder } from '../lib/orders.ts';
import { speakLine, unlockSpeech } from '../lib/speech.ts';
import { dayKey, streakCount } from '../lib/time.ts';
import { createHabit, createTask } from '../lib/factory.ts';
import { interpretCommand } from '../lib/groq.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { getRepository, loadLocalBoard, migrateLocalToCloud } from '../lib/repository.ts';
import { cloudEnabled, supabase } from '../lib/supabase.ts';
import { snoozeTarget } from '../lib/time.ts';
import type { Habit, SnoozePreset, Task } from '../types.ts';
import { CommandContext } from './context.ts';
import type { CommandCenter, FocusSession, ProviderProps } from './types.ts';

function authMessage(message: string): string {
  if (/failed to fetch|networkerror|load failed|network request failed|unexpected end of json input/i.test(message)) {
    return 'This device could not reach the uplink. Reload the page, then press ENGAGE again.';
  }
  return message;
}

function initialBoard(): { tasks: Task[]; habits: Habit[]; ready: boolean } {
  if (cloudEnabled) return { tasks: [], habits: [], ready: false };
  const board = loadLocalBoard();
  return { tasks: board.tasks, habits: board.habits, ready: true };
}

export function CommandProvider({ children }: ProviderProps) {
  const [snapshot] = useState(initialBoard);
  const [tasks, setTasks] = useState<Task[]>(snapshot.tasks);
  const [habits, setHabits] = useState<Habit[]>(snapshot.habits);
  const [ready, setReady] = useState(snapshot.ready);
  const [userId, setUserId] = useState<string | null>(cloudEnabled ? null : 'local');
  const [email, setEmail] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('arvis.muted') === '1';
    } catch {
      return false;
    }
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<Task[]>([]);
  const [degraded, setDegraded] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [submitting, setSubmitting] = useState(false);
  const [focus, setFocus] = useState<FocusSession | null>(null);
  const [debrief, setDebrief] = useState<string | null>(null);
  const [debriefAt, setDebriefAt] = useState(debriefClock);
  const overdueRef = useRef<number | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const tasksRef = useRef(tasks);
  const habitsRef = useRef(habits);
  const userIdRef = useRef(userId);
  const tokenRef = useRef<string | null>(null);
  const bannerTimer = useRef<number | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    tasksRef.current = tasks;
    habitsRef.current = habits;
    userIdRef.current = userId;
  }, [tasks, habits, userId]);

  const announce = useCallback((message: string) => {
    setBanner(message);
    if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(null), 8000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const repo = getRepository();
      const [nextTasks, nextHabits] = await Promise.all([repo.listTasks(), repo.listHabits()]);
      setTasks(nextTasks);
      setHabits(nextHabits);
      setDegraded(false);
    } catch {
      setDegraded(true);
    }
  }, []);

  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      unlockSpeech();
    };
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(
    () => () => {
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!cloudEnabled || !supabase) return;
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (!active) return;
        void (async () => {
          const user = session?.user ?? null;
          tokenRef.current = session?.access_token ?? null;
          setUserId(user?.id ?? null);
          setEmail(user?.email ?? null);
          if (!user) {
            setTasks([]);
            setHabits([]);
            setReady(true);
            return;
          }
          try {
            await migrateLocalToCloud(user.id);
            const repo = getRepository();
            const [nextTasks, nextHabits] = await Promise.all([repo.listTasks(), repo.listHabits()]);
            if (!active) return;
            setTasks(nextTasks);
            setHabits(nextHabits);
            setDegraded(false);
          } catch {
            if (active) setDegraded(true);
          } finally {
            if (active) setReady(true);
          }
        })();
      }, 0);
    });
    const timer = window.setTimeout(() => setReady(true), 8000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  const enqueueAlert = useCallback((task: Task) => {
    setAlerts((queue) => {
      const exists = queue.some((item) => item.id === task.id && item.reminder_at === task.reminder_at);
      return exists ? queue : [...queue, task];
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const now = new Date();
    if (claimMorning(now)) {
      const text = morningBrief(tasks, habits, now);
      announce(text);
      if (!muted) speakLine(text);
    }
    if (debriefDue(now)) setDebrief((current) => current ?? debriefCopy(tasks, habits, now));
  }, [ready, tasks, habits, muted, announce]);

  useEffect(() => {
    const count = tasks.filter((task) => isOverdue(task, new Date())).length;
    if (overdueRef.current !== null && overdueRef.current > 0 && count === 0) {
      announce('Board is clean, Sir.');
      if (!muted && !isQuiet(new Date())) {
        playChime();
        speakLine('Board is clean, Sir.');
      }
    }
    overdueRef.current = count;
  }, [tasks, muted, announce]);

  useReminders(tasks, muted, () => tokenRef.current, enqueueAlert);

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const current = tasksRef.current.find((task) => task.id === id);
      if (!current) return;
      const next: Task = { ...current, ...patch, updated_at: new Date().toISOString() };
      setTasks((prev) => prev.map((task) => (task.id === id ? next : task)));
      void getRepository()
        .saveTask(next)
        .catch(() => {
          setDegraded(true);
          announce('Sync fault. The last change may not have reached the uplink.');
          void refresh();
        });
    },
    [announce, refresh],
  );

  const completeTask = useCallback(
    (id: string) => {
      const current = tasksRef.current.find((task) => task.id === id);
      if (!current) return;
      const completed = !current.completed;
      updateTask(id, { completed, completed_at: completed ? new Date().toISOString() : null });
      if (completed) setAlerts((queue) => queue.filter((task) => task.id !== id));
    },
    [updateTask],
  );

  const snoozeTask = useCallback(
    (id: string, preset: SnoozePreset) => {
      const when = snoozeTarget(preset).toISOString();
      updateTask(id, { due_at: when, reminder_at: when });
      setAlerts((queue) => queue.filter((task) => task.id !== id));
    },
    [updateTask],
  );

  const deleteTask = useCallback(
    (id: string) => {
      setTasks((prev) => prev.filter((task) => task.id !== id));
      setAlerts((queue) => queue.filter((task) => task.id !== id));
      void getRepository()
        .removeTask(id)
        .catch(() => {
          setDegraded(true);
          announce('Sync fault. Restoring the queue from the uplink.');
          void refresh();
        });
    },
    [announce, refresh],
  );

  const submitCommand = useCallback(
    async (raw: string) => {
      const command = raw.trim();
      if (!command || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      unlockAudio();
      void requestNotificationPermission();
      try {
        const owner = userIdRef.current;
        if (!owner) {
          announce('Uplink is still linking. Repeat the directive in a moment.');
          return;
        }
        const say = (text: string) => {
          announce(text);
          if (!muted && !isQuiet(new Date())) speakLine(text);
        };
        const order = parseOrder(command);
        if (order.kind === 'status') {
          say(morningBrief(tasksRef.current, habitsRef.current, new Date()).replace('Good morning, Sir.', 'Status, Sir.'));
          return;
        }
        if (order.kind === 'streak') {
          const habit = matchHabit(habitsRef.current, order.query);
          say(habit ? `${habit.name} streak is ${streakCount(habit.completions, new Date())}, Sir.` : `No protocol matches ${order.query}.`);
          return;
        }
        if (order.kind === 'finish') {
          const habit = matchHabit(habitsRef.current, order.query);
          if (habit) {
            const today = dayKey(new Date());
            if (!habit.completions.includes(today)) toggleHabit(habit.id, today);
            say(`${habit.name} marked for today, Sir.`);
            return;
          }
          const found = matchTask(tasksRef.current, order.query);
          if (!found) {
            say(`No open mission matches ${order.query}.`);
            return;
          }
          completeTask(found.id);
          say(`${found.title} complete, Sir.`);
          return;
        }
        if (order.kind === 'move') {
          const found = matchTask(tasksRef.current, order.query);
          if (!found) {
            say(`No open mission matches ${order.query}.`);
            return;
          }
          snoozeTask(found.id, 'tomorrow');
          say(`${found.title} moved to tomorrow, Sir.`);
          return;
        }
        const clauses = order.kind === 'chain' ? order.clauses : [command];
        const replies: string[] = [];
        for (const clause of clauses) {
          const result = await interpretCommand(clause, new Date());
          if (result.kind === 'habit') {
            const habit = createHabit(owner, result.name);
            await getRepository().saveHabit(habit);
            setHabits((prev) => [habit, ...prev]);
            replies.push(result.jarvis_reply);
            continue;
          }
          const task = createTask(owner, result.directive);
          await getRepository().saveTask(task);
          setTasks((prev) => [task, ...prev]);
          replies.push(result.directive.jarvis_reply);
        }
        say(replies.join(' '));
      } catch (error) {
        const detail = error instanceof Error ? error.message.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
        announce(detail ? `Directive rejected. ${detail}` : 'Directive rejected. The core could not store that command.');
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [announce, completeTask, muted, snoozeTask],
  );

  const addHabit = useCallback(
    async (name: string) => {
      const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!clean) return;
      const habit = createHabit(userIdRef.current ?? 'local', clean);
      await getRepository().saveHabit(habit);
      setHabits((prev) => [habit, ...prev]);
      announce(`Protocol online, Sir. ${clean} added to the daily matrix.`);
    },
    [announce],
  );

  const toggleHabit = useCallback(
    (id: string, day: string) => {
      const current = habitsRef.current.find((habit) => habit.id === id);
      if (!current) return;
      const completions = current.completions.includes(day)
        ? current.completions.filter((entry) => entry !== day)
        : [...current.completions, day].sort((a, b) => a.localeCompare(b));
      const next = { ...current, completions };
      setHabits((prev) => prev.map((habit) => (habit.id === id ? next : habit)));
      void getRepository()
        .saveHabit(next)
        .catch(() => {
          setDegraded(true);
          announce('Sync fault. Protocol matrix was not saved.');
          void refresh();
        });
    },
    [announce, refresh],
  );

  const deleteHabit = useCallback(
    (id: string) => {
      setHabits((prev) => prev.filter((habit) => habit.id !== id));
      void getRepository()
        .removeHabit(id)
        .catch(() => {
          setDegraded(true);
          announce('Sync fault. Restoring protocols from the uplink.');
          void refresh();
        });
    },
    [announce, refresh],
  );

  const startFocus = useCallback((kind: 'task' | 'habit', id: string, minutes: number) => {
    const title = kind === 'task' ? tasksRef.current.find((task) => task.id === id)?.title : habitsRef.current.find((habit) => habit.id === id)?.name;
    if (!title) return;
    setFocus({ kind, id, title, endsAt: Date.now() + minutes * 60_000 });
    const text = `Focus protocol engaged, Sir. ${minutes} minutes on ${title}.`;
    announce(text);
    if (!muted && !isQuiet(new Date())) speakLine(text);
  }, [announce, muted]);

  const cancelFocus = useCallback(() => {
    setFocus(null);
    announce('Focus protocol aborted, Sir.');
  }, [announce]);

  useEffect(() => {
    if (!focus) return;
    const delay = Math.max(0, focus.endsAt - Date.now());
    const timer = window.setTimeout(() => {
      if (focus.kind === 'task') completeTask(focus.id);
      else {
        const habit = habitsRef.current.find((item) => item.id === focus.id);
        const today = dayKey(new Date());
        if (habit && !habit.completions.includes(today)) toggleHabit(habit.id, today);
      }
      const text = 'Protocol complete, Sir.';
      announce(text);
      if (!muted && !isQuiet(new Date())) speakLine(text);
      setFocus(null);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [focus, completeTask, toggleHabit, muted, announce]);

  const dismissDebrief = useCallback(() => {
    markDebriefed(new Date());
    setDebrief(null);
  }, []);

  const setDebriefClock = useCallback((value: string) => {
    saveDebriefClock(value);
    setDebriefAt(value);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      const next = !current;
      try {
        localStorage.setItem('arvis.muted', next ? '1' : '0');
      } catch {
        // Private mode can reject storage. The session still honors the toggle.
      }
      return next;
    });
  }, []);

  const signIn = useCallback(async (nextEmail: string, password: string) => {
    if (!supabase) return;
    if (password.length < 6) {
      setAuthError('Passphrase must be at least 6 characters.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: nextEmail.trim(), password });
      if (error) setAuthError(authMessage(error.message));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in failed.';
      setAuthError(authMessage(message));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signUp = useCallback(async (nextEmail: string, password: string) => {
    if (!supabase) return;
    if (password.length < 6) {
      setAuthError('Passphrase must be at least 6 characters.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      const { data: created, error } = await supabase.auth.signUp({ email: nextEmail.trim(), password });
      if (error) {
        setAuthError(authMessage(error.message));
        return;
      }
      if (!created.session) setAuthInfo('Identity created. Confirm the uplink email, then engage.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-up failed.';
      setAuthError(authMessage(message));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    tokenRef.current = null;
    setAlerts([]);
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const status = !cloudEnabled
    ? 'LOCAL // STANDALONE'
    : !online
      ? 'OFFLINE // CACHED'
      : degraded
        ? 'UPLINK // DEGRADED'
        : 'ONLINE // SYNCED';

  const value: CommandCenter = {
    mode: cloudEnabled ? 'cloud' : 'local',
    status,
    nominal: status === 'LOCAL // STANDALONE' || status === 'ONLINE // SYNCED',
    email,
    tasks,
    habits,
    muted,
    banner,
    alerts,
    submitting,
    pressure: boardPressure(tasks, new Date()),
    focus,
    debrief,
    debriefAt,
    toggleMute,
    startFocus,
    cancelFocus,
    dismissDebrief,
    setDebriefClock,
    announce,
    submitCommand,
    completeTask,
    snoozeTask,
    deleteTask,
    addHabit,
    toggleHabit,
    deleteHabit,
    signOut,
  };

  if (!ready) return <BootScreen />;
  if (cloudEnabled && !userId) {
    return <AuthGate busy={authBusy} error={authError} info={authInfo} onSignIn={signIn} onSignUp={signUp} />;
  }

  return <CommandContext.Provider value={value}>{children}</CommandContext.Provider>;
}
