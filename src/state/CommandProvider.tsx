import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthGate } from '../components/AuthGate.tsx';
import { BootScreen } from '../components/BootScreen.tsx';
import { useReminders } from '../hooks/useReminders.ts';
import { playChime, unlockAudio } from '../lib/audio.ts';
import { callsign, saveCallsign } from '../lib/callsign.ts';
import { boardPressure, claimMorning, debriefClock, debriefCopy, debriefDue, isOverdue, isQuiet, markDebriefed, morningBrief, saveDebriefClock } from '../lib/daycycle.ts';
import { boardContext, isDismiss, localAside, resolveTask, type AideTurn } from '../lib/dialogue.ts';
import {
  clashSpeech,
  clockFrom,
  clockLabel,
  directiveFrom,
  dossierLine,
  draftPlan,
  findClash,
  isNo,
  isYes,
  markWeekly,
  namedAs,
  noteCompletion,
  planScope,
  planSpeech,
  pullQuery,
  screenOrder,
  usualLine,
  shouldLog,
  wantsReminder,
  weeklyCopy,
  weeklyDue,
  weekStamp,
  type HoldView,
  type Lens,
  type Pending,
  type PlanLine,
} from '../lib/presence.ts';
import { claudeAdvise } from '../lib/claudeBrain.ts';
import { advise, groqConfigured, interpretCommand } from '../lib/groq.ts';
import { matchHabit, parseOrder } from '../lib/orders.ts';
import { parseRevision } from '../lib/revisions.ts';
import { clockToday, inferRepeat, listLeftovers, nextOccurrence, rememberKept, repeatPhrase } from '../lib/schedule.ts';
import { speakLine, unlockSpeech } from '../lib/speech.ts';
import { dayKey, snoozeTarget, stamp, streakCount } from '../lib/time.ts';
import { createHabit, createTask } from '../lib/factory.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { getRepository, loadLocalBoard, migrateLocalToCloud } from '../lib/repository.ts';
import { cloudEnabled, supabase } from '../lib/supabase.ts';
import { fallbackDirective } from '../lib/fallbackParser.ts';
import type { Directive, Habit, SnoozePreset, Task } from '../types.ts';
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
  const threadRef = useRef<AideTurn[]>([]);
  const lastSubjectRef = useRef<string | null>(null);
  const pendingRef = useRef<Pending>(null);
  const weeklySpoken = useRef('');
  const [hold, setHold] = useState<HoldView | null>(null);
  const [lens, setLensState] = useState<Lens>('TODAY');
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [weekly, setWeekly] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [leftoverOpen, setLeftoverOpen] = useState(false);
  const [keptTick, setKeptTick] = useState(0);
  const offeredDay = useRef('');
  const lastCreatedRef = useRef<string | null>(null);
  const [spokenName, setSpokenNameState] = useState(callsign);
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
    try {
      lastCreatedRef.current = sessionStorage.getItem('arvis.lastCreated');
    } catch {
      lastCreatedRef.current = null;
    }
  }, []);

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
      const pattern = usualLine(tasks, now);
      const text = [morningBrief(tasks, habits, now), pattern].filter(Boolean).join(' ');
      announce(text);
      if (!muted) speakLine(text);
    }
    const missed = listLeftovers(tasks, now);
    if (!isQuiet(now) && missed.length > 0 && offeredDay.current !== dayKey(now)) {
      offeredDay.current = dayKey(now);
      setLeftoverOpen(true);
    }
    if (debriefDue(now)) setDebrief((current) => current ?? debriefCopy(tasks, habits, now));
    if (weeklyDue(now)) {
      const text = weeklyCopy(tasks, habits, now);
      setWeekly((current) => current ?? text);
      const stamp = weekStamp(now);
      if (weeklySpoken.current !== stamp) {
        weeklySpoken.current = stamp;
        announce(text);
        if (!muted && !isQuiet(now)) speakLine(text);
      }
    }
  }, [ready, tasks, habits, muted, announce]);

  useEffect(() => {
    const count = tasks.filter((task) => isOverdue(task, new Date())).length;
    if (overdueRef.current !== null && overdueRef.current > 0 && count === 0) {
      const clear = `That's everything, ${callsign()}. The board is clear. Well done.`;
      announce(clear);
      if (!muted && !isQuiet(new Date())) {
        playChime();
        speakLine(clear);
      }
    }
    overdueRef.current = count;
  }, [tasks, muted, announce]);

  const nudgeHabit = useCallback(
    (habit: Habit) => {
      const text = `${habit.name} is still open today, ${callsign()}. A small nudge, whenever you're ready.`;
      announce(text);
      if (!muted && !isQuiet(new Date())) speakLine(text);
    },
    [announce, muted],
  );

  useReminders(tasks, habits, muted, () => tokenRef.current, enqueueAlert, nudgeHabit);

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
      if (!current.completed && current.repeat) {
        const anchor = current.due_at ? new Date(current.due_at) : new Date();
        const next = nextOccurrence(current.repeat, anchor, new Date());
        const iso = next.toISOString();
        updateTask(id, { due_at: iso, reminder_at: iso, completed: false, completed_at: null });
        setAlerts((queue) => queue.filter((task) => task.id !== id));
        noteCompletion(current.title, new Date());
        const line = `Done for now, ${callsign()}. I'll ask again ${repeatPhrase(current.repeat)} at ${stamp(next, 'HH:mm')}.`;
        announce(line);
        if (!muted && !isQuiet(new Date())) speakLine(line);
        return;
      }
      const completed = !current.completed;
      updateTask(id, { completed, completed_at: completed ? new Date().toISOString() : null });
      if (completed) {
        noteCompletion(current.title, new Date());
        setAlerts((queue) => queue.filter((task) => task.id !== id));
      }
    },
    [announce, muted, updateTask],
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
    async (raw: string): Promise<'dismiss' | 'continue'> => {
      const command = raw.trim();
      if (!command || submittingRef.current) return 'continue';
      submittingRef.current = true;
      setSubmitting(true);
      unlockAudio();
      void requestNotificationPermission();
      try {
        const owner = userIdRef.current;
        if (!owner) {
          announce('Uplink is still linking. Repeat the directive in a moment.');
          return 'continue';
        }
        const say = (text: string) => {
          announce(text);
          if (!muted && !isQuiet(new Date())) speakLine(text);
          const userTurn: AideTurn = { role: 'user', content: command };
          const replyTurn: AideTurn = { role: 'assistant', content: text };
          threadRef.current = [...threadRef.current, userTurn, replyTurn].slice(-8);
        };
        if (isDismiss(command)) {
          say(`Of course, ${callsign()}. I'll be right here when you need me.`);
          return 'dismiss';
        }
        const place = async (directive: Directive, force: boolean): Promise<'held' | 'saved'> => {
          if (!force && directive.due_at) {
            const clash = findClash(tasksRef.current, directive.due_at);
            if (clash) {
              const speech = clashSpeech(clash.other.title, clash.suggested);
              pendingRef.current = { kind: 'clash', draft: directive, suggested: clash.suggested.toISOString(), other: clash.other.title };
              setHold({ kind: 'clash', speech, lines: [] });
              return 'held';
            }
          }
          const task = createTask(owner, directive);
          await getRepository().saveTask(task);
          setTasks((prev) => [task, ...prev]);
          lastSubjectRef.current = task.id;
          lastCreatedRef.current = task.id;
          try {
            sessionStorage.setItem('arvis.lastCreated', task.id);
          } catch {
            // Undo still works until the page reloads.
          }
          return 'saved';
        };
        const pending = pendingRef.current;
        if (pending && isYes(command)) {
          if (pending.kind === 'plan') {
            for (const line of pending.lines) {
              await place(
                { title: line.title, due_at: line.due_at, reminder_at: line.due_at, priority: line.priority, category: line.category, jarvis_reply: '', repeat: null },
                true,
              );
            }
            pendingRef.current = null;
            setHold(null);
            say(`All saved for you, ${callsign()}.`);
            return 'continue';
          }
          if (pending.kind === 'clash') {
            await place({ ...pending.draft, due_at: pending.suggested, reminder_at: pending.suggested }, true);
            pendingRef.current = null;
            setHold(null);
            say(`I've moved it to ${clockLabel(new Date(pending.suggested))} for you, ${callsign()}.`);
            return 'continue';
          }
        }
        if (pending && isNo(command)) {
          if (pending.kind === 'clash') await place(pending.draft, true);
          pendingRef.current = null;
          setHold(null);
          say(pending.kind === 'clash' ? `Of course. I'll keep the time you chose, ${callsign()}.` : `That's all right, ${callsign()}. I'm here.`);
          return 'continue';
        }
        if (pending?.kind === 'time') {
          const when = clockFrom(command, new Date());
          if (when) {
            const directive = directiveFrom(pending.title, when, command);
            directive.priority = pending.priority;
            directive.category = pending.category;
            directive.repeat = pending.repeat;
            const placed = await place(directive, false);
            if (placed === 'held' && pendingRef.current?.kind === 'clash') {
              say(clashSpeech(pendingRef.current.other, new Date(pendingRef.current.suggested)));
              return 'continue';
            }
            pendingRef.current = null;
            setHold(null);
            say(
              pending.repeat
                ? `Lovely. I'll remind you ${repeatPhrase(pending.repeat)} at ${clockLabel(when)}, ${callsign()}.`
                : `Lovely. I'll remind you at ${clockLabel(when)}, ${callsign()}.`,
            );
            return 'continue';
          }
        }
        const renamed = namedAs(command);
        if (renamed) {
          saveCallsign(renamed);
          const next = callsign();
          setSpokenNameState(next);
          say(`What a nice name. I'll call you ${next}.`);
          return 'continue';
        }
        const scope = planScope(command);
        if (scope) {
          const lines: PlanLine[] = draftPlan(tasksRef.current, habitsRef.current, new Date(), scope);
          const speech = planSpeech(lines, scope);
          pendingRef.current = lines.length > 0 ? { kind: 'plan', lines } : null;
          setHold(lines.length > 0 ? { kind: 'plan', speech, lines } : null);
          say(speech);
          return 'continue';
        }
        const screen = screenOrder(command);
        if (screen) {
          if (screen === 'matrix') document.getElementById('habit-matrix')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (screen === 'late') setLensState('LATE');
          if (screen === 'all') setLensState('ALL');
          if (screen === 'today' || screen === 'clear') setLensState('TODAY');
          if (screen === 'clear') setDossierId(null);
          if (screen === 'clear') document.getElementById('task-queue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          say(
            screen === 'matrix'
              ? `Here are your habits, ${callsign()}.`
              : screen === 'late'
                ? `These are the ones that could use a little care, ${callsign()}.`
                : screen === 'clear'
                  ? `All tucked away, ${callsign()}.`
                  : `Here's your list, ${callsign()}.`,
          );
          return 'continue';
        }
        const pulled = pullQuery(command);
        if (pulled) {
          const found = resolveTask(tasksRef.current, pulled, lastSubjectRef.current);
          if (!found) {
            say(`I couldn't find ${pulled}, ${callsign()}. Tell me a little more and I'll look again.`);
            return 'continue';
          }
          lastSubjectRef.current = found.id;
          setDossierId(found.id);
          say(dossierLine(found, new Date()));
          return 'continue';
        }
        const revision = parseRevision(command, new Date());
        if (revision) {
          if (revision.kind === 'undo') {
            const id = lastCreatedRef.current;
            const last = id ? tasksRef.current.find((item) => item.id === id) : undefined;
            if (!last) {
              say(`I don't have a line to take back, ${callsign()}.`);
              return 'continue';
            }
            lastCreatedRef.current = null;
            try {
              sessionStorage.removeItem('arvis.lastCreated');
            } catch {
              // The task is still removed from the board.
            }
            deleteTask(last.id);
            say(`I've taken ${last.title} back, ${callsign()}.`);
            return 'continue';
          }
          if (revision.kind === 'nudge') {
            const habit = matchHabit(habitsRef.current, revision.query);
            if (!habit) {
              say(`I couldn't find that habit, ${callsign()}.`);
              return 'continue';
            }
            const next = { ...habit, nudge_at: revision.time };
            setHabits((prev) => prev.map((item) => (item.id === habit.id ? next : item)));
            void getRepository().saveHabit(next);
            say(
              revision.time
                ? `I'll ask about ${habit.name} at ${revision.time} if the day is still open, ${callsign()}.`
                : `I won't nudge ${habit.name} anymore, ${callsign()}.`,
            );
            return 'continue';
          }
          const foundTask = resolveTask(tasksRef.current, revision.query, lastSubjectRef.current);
          if (!foundTask) {
            say(`I couldn't find that one, ${callsign()}.`);
            return 'continue';
          }
          lastSubjectRef.current = foundTask.id;
          if (revision.kind === 'priority') {
            updateTask(foundTask.id, { priority: revision.priority });
            say(`I've marked ${foundTask.title} as ${revision.priority.toLowerCase()}, ${callsign()}.`);
            return 'continue';
          }
          if (revision.kind === 'rename') {
            updateTask(foundTask.id, { title: revision.title });
            say(`I'll call that ${revision.title} now, ${callsign()}.`);
            return 'continue';
          }
          if (revision.kind === 'when') {
            const iso = revision.when.toISOString();
            updateTask(foundTask.id, { due_at: iso, reminder_at: iso });
            setAlerts((queue) => queue.filter((task) => task.id !== foundTask.id));
            say(`I've moved ${foundTask.title} to ${clockLabel(revision.when)}, ${callsign()}.`);
            return 'continue';
          }
          if (revision.kind === 'today') {
            const iso = clockToday(foundTask.due_at ?? new Date().toISOString(), new Date()).toISOString();
            updateTask(foundTask.id, { due_at: iso, reminder_at: iso });
            rememberKept(foundTask.id, new Date());
            setKeptTick((value) => value + 1);
            setAlerts((queue) => queue.filter((task) => task.id !== foundTask.id));
            say(`I've brought ${foundTask.title} onto today, ${callsign()}.`);
            return 'continue';
          }
          if (revision.kind === 'keep') {
            rememberKept(foundTask.id, new Date());
            setKeptTick((value) => value + 1);
            say(`I'll leave ${foundTask.title} where it is, ${callsign()}.`);
            return 'continue';
          }
          if (revision.kind === 'repeat') {
            const anchor = foundTask.due_at ? new Date(foundTask.due_at) : new Date();
            const next = nextOccurrence(revision.repeat, anchor, new Date());
            const iso = foundTask.due_at && new Date(foundTask.due_at).getTime() > Date.now() ? foundTask.due_at : next.toISOString();
            updateTask(foundTask.id, { repeat: revision.repeat, due_at: iso, reminder_at: iso });
            say(`I'll repeat ${foundTask.title} ${repeatPhrase(revision.repeat)}, ${callsign()}.`);
            return 'continue';
          }
          if (foundTask.repeat) {
            const anchor = foundTask.due_at ? new Date(foundTask.due_at) : new Date();
            const end = new Date();
            end.setHours(23, 59, 0, 0);
            const next = nextOccurrence(foundTask.repeat, anchor, end);
            updateTask(foundTask.id, { due_at: next.toISOString(), reminder_at: next.toISOString() });
            rememberKept(foundTask.id, new Date());
            setKeptTick((value) => value + 1);
            say(`I've skipped ${foundTask.title} ahead to ${clockLabel(next)}, ${callsign()}.`);
            return 'continue';
          }
          rememberKept(foundTask.id, new Date());
          setKeptTick((value) => value + 1);
          deleteTask(foundTask.id);
          say(`I've dropped ${foundTask.title}, ${callsign()}.`);
          return 'continue';
        }
        if (wantsReminder(command)) {
          const drafted = fallbackDirective(command, new Date());
          if (!drafted.due_at) {
            const speech = `Of course, ${callsign()}. What time would you like?`;
            pendingRef.current = { kind: 'time', title: drafted.title, priority: drafted.priority, category: drafted.category, repeat: drafted.repeat };
            setHold({ kind: 'time', speech, lines: [] });
            say(speech);
            return 'continue';
          }
        }
        const aside = localAside(command, tasksRef.current, new Date());
        if (aside) {
          say(aside);
          return 'continue';
        }
        try {
            const board = boardContext(tasksRef.current, habitsRef.current, new Date());
            const name = callsign();
            let advice;
            try {
              advice = await claudeAdvise(command, board, threadRef.current, name);
            } catch {
              if (!groqConfigured()) throw new Error('local');
              advice = await advise(command, board, threadRef.current, name, new Date());
            }
            let stored = false;
            for (const action of advice.actions) {
              if (action.type === 'create' && action.title) {
                stored = true;
                const placed = await place(
                  {
                    title: action.title,
                    due_at: action.due_at,
                    reminder_at: action.reminder_at ?? action.due_at,
                    priority: action.priority,
                    category: action.category || 'PERSONAL',
                    jarvis_reply: advice.reply,
                    repeat: inferRepeat(command),
                  },
                  false,
                );
                if (placed === 'held' && pendingRef.current?.kind === 'clash') {
                  say(clashSpeech(pendingRef.current.other, new Date(pendingRef.current.suggested)));
                  return 'continue';
                }
              } else if (action.type === 'complete') {
                const found = resolveTask(tasksRef.current, action.query || action.title, lastSubjectRef.current);
                if (found) {
                  stored = true;
                  lastSubjectRef.current = found.id;
                  completeTask(found.id);
                }
              } else if (action.type === 'move') {
                const found = resolveTask(tasksRef.current, action.query || action.title, lastSubjectRef.current);
                if (found) {
                  stored = true;
                  lastSubjectRef.current = found.id;
                  snoozeTask(found.id, action.when);
                }
              } else if (action.type === 'habit' && action.name) {
                stored = true;
                const habit = createHabit(owner, action.name);
                await getRepository().saveHabit(habit);
                setHabits((prev) => [habit, ...prev]);
              } else if (action.type === 'mark_habit') {
                const habit = matchHabit(habitsRef.current, action.query || action.name);
                const today = dayKey(new Date());
                if (habit && !habit.completions.includes(today)) {
                  stored = true;
                  toggleHabit(habit.id, today);
                }
              }
            }
            if (stored || !shouldLog(command)) {
              say(advice.reply);
              return 'continue';
            }
          } catch {
            // The local parser still takes the order.
          }
        const order = parseOrder(command);
        if (order.kind === 'status') {
          say(morningBrief(tasksRef.current, habitsRef.current, new Date()).replace(`Good morning, ${callsign()}.`, `Here's how your day looks, ${callsign()}.`));
          return 'continue';
        }
        if (order.kind === 'streak') {
          const habit = matchHabit(habitsRef.current, order.query);
          say(habit ? `${habit.name} is on a ${streakCount(habit.completions, new Date())} day streak, ${callsign()}. That's wonderful.` : `I couldn't find that habit, ${callsign()}.`);
          return 'continue';
        }
        if (order.kind === 'finish') {
          const habit = matchHabit(habitsRef.current, order.query);
          if (habit) {
            const today = dayKey(new Date());
            if (!habit.completions.includes(today)) toggleHabit(habit.id, today);
            say(`Done. I've marked ${habit.name} for today, ${callsign()}.`);
            return 'continue';
          }
          const found = resolveTask(tasksRef.current, order.query, lastSubjectRef.current);
          if (!found) {
            say(`I couldn't find that one, ${callsign()}.`);
            return 'continue';
          }
          lastSubjectRef.current = found.id;
          completeTask(found.id);
          say(`${found.title} is done, ${callsign()}. Nicely handled.`);
          return 'continue';
        }
        if (order.kind === 'move') {
          const found = resolveTask(tasksRef.current, order.query, lastSubjectRef.current);
          if (!found) {
            say(`I couldn't find that one, ${callsign()}.`);
            return 'continue';
          }
          lastSubjectRef.current = found.id;
          snoozeTask(found.id, 'tomorrow');
          say(`I've moved ${found.title} to tomorrow for you, ${callsign()}.`);
          return 'continue';
        }
        const clauses = order.kind === 'chain' ? order.clauses : [command];
        const replies: string[] = [];
        for (const clause of clauses) {
          const result = await interpretCommand(clause, new Date());
          if (result.kind === 'habit') {
            const habit = createHabit(owner, result.name, result.nudge_at);
            await getRepository().saveHabit(habit);
            setHabits((prev) => [habit, ...prev]);
            replies.push(result.jarvis_reply);
            continue;
          }
          const placed = await place(result.directive, false);
          if (placed === 'held' && pendingRef.current?.kind === 'clash') {
            say(clashSpeech(pendingRef.current.other, new Date(pendingRef.current.suggested)));
            return 'continue';
          }
          replies.push(result.directive.jarvis_reply);
        }
        say(replies.join(' '));
        return 'continue';
      } catch (error) {
        const detail = error instanceof Error ? error.message.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
        announce(detail ? `Directive rejected. ${detail}` : 'Directive rejected. The core could not store that command.');
        return 'continue';
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [announce, completeTask, deleteTask, muted, snoozeTask, updateTask],
  );

  const addHabit = useCallback(
    async (name: string) => {
      const clean = name.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!clean) return;
      const habit = createHabit(userIdRef.current ?? 'local', clean);
      await getRepository().saveHabit(habit);
      setHabits((prev) => [habit, ...prev]);
      announce(`That's a lovely one. I've added ${clean} for you.`);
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

  const reviseTask = useCallback(
    (id: string, patch: { title?: string; due_at?: string | null; reminder_at?: string | null; priority?: Task['priority']; repeat?: Task['repeat'] }) => {
      updateTask(id, patch);
      setAlerts((queue) => queue.filter((task) => task.id !== id));
      lastSubjectRef.current = id;
      setEditingId(null);
    },
    [updateTask],
  );

  const settleLeftover = useCallback(
    (id: string, action: 'keep' | 'today' | 'drop') => {
      const found = tasksRef.current.find((task) => task.id === id);
      if (!found) return;
      const now = new Date();
      rememberKept(id, now);
      setKeptTick((value) => value + 1);
      if (action === 'keep') return;
      if (action === 'today') {
        const iso = clockToday(found.due_at ?? now.toISOString(), now).toISOString();
        updateTask(id, { due_at: iso, reminder_at: iso });
        setAlerts((queue) => queue.filter((task) => task.id !== id));
        return;
      }
      if (found.repeat) {
        const anchor = found.due_at ? new Date(found.due_at) : now;
        const end = new Date(now);
        end.setHours(23, 59, 0, 0);
        const next = nextOccurrence(found.repeat, anchor, end);
        updateTask(id, { due_at: next.toISOString(), reminder_at: next.toISOString() });
        return;
      }
      deleteTask(id);
    },
    [deleteTask, updateTask],
  );

  const dismissLeftovers = useCallback(() => {
    const now = new Date();
    for (const task of listLeftovers(tasksRef.current, now)) rememberKept(task.id, now);
    setKeptTick((value) => value + 1);
    setLeftoverOpen(false);
  }, []);

  const setHabitNudge = useCallback(
    (id: string, nudgeAt: string | null) => {
      const current = habitsRef.current.find((habit) => habit.id === id);
      if (!current) return;
      const next = { ...current, nudge_at: nudgeAt };
      setHabits((prev) => prev.map((habit) => (habit.id === id ? next : habit)));
      void getRepository()
        .saveHabit(next)
        .catch(() => {
          setDegraded(true);
          announce('Sync fault. The nudge was not saved.');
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
    const text = `I'm right here with you, ${callsign()}. ${minutes} quiet minutes for ${title}.`;
    announce(text);
    if (!muted && !isQuiet(new Date())) speakLine(text);
  }, [announce, muted]);

  const cancelFocus = useCallback(() => {
    setFocus(null);
    announce(`That's all right, ${callsign()}. We can stop here.`);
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
      const text = `That's the time, ${callsign()}. You did beautifully.`;
      announce(text);
      if (!muted && !isQuiet(new Date())) speakLine(text);
      setFocus(null);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [focus, completeTask, toggleHabit, muted, announce]);

  const openDossier = useCallback(
    (id: string) => {
      const task = tasksRef.current.find((item) => item.id === id);
      if (!task) return;
      setDossierId(id);
      const line = dossierLine(task, new Date());
      announce(line);
      if (!muted && !isQuiet(new Date())) speakLine(line);
    },
    [announce, muted],
  );

  const closeDossier = useCallback(() => setDossierId(null), []);

  const setSpokenName = useCallback((name: string) => {
    saveCallsign(name);
    setSpokenNameState(callsign());
  }, []);

  const dismissWeekly = useCallback(() => {
    markWeekly(new Date());
    setWeekly(null);
  }, []);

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

  const leftovers = useMemo(() => listLeftovers(tasks, new Date()), [tasks, keptTick]);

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
    spokenName,
    lens,
    hold,
    dossierId,
    weekly,
    editingId,
    leftovers,
    leftoverOpen,
    toggleMute,
    setSpokenName,
    setLens: setLensState,
    openDossier,
    closeDossier,
    dismissWeekly,
    startFocus,
    cancelFocus,
    dismissDebrief,
    setDebriefClock,
    announce,
    submitCommand,
    completeTask,
    snoozeTask,
    deleteTask,
    reviseTask,
    editTask: setEditingId,
    closeEditor: () => setEditingId(null),
    settleLeftover,
    dismissLeftovers,
    setHabitNudge,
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
