import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Priority, RepeatRule } from '../types.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

function localValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TaskEditor() {
  const { editingId, tasks, reviseTask, closeEditor } = useCommandCenter();
  const task = tasks.find((item) => item.id === editingId) ?? null;
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [priority, setPriority] = useState<Priority>('ROUTINE');
  const [repeat, setRepeat] = useState<RepeatRule | ''>('');

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setWhen(localValue(task.due_at));
    setPriority(task.priority);
    setRepeat(task.repeat ?? '');
  }, [task]);

  if (!task) return null;

  const save = (event: FormEvent) => {
    event.preventDefault();
    const nextTitle = title.trim();
    if (!nextTitle) return;
    const due = when ? new Date(when) : null;
    const iso = due && !Number.isNaN(due.getTime()) ? due.toISOString() : null;
    reviseTask(task.id, {
      title: nextTitle,
      due_at: iso,
      reminder_at: iso,
      priority,
      repeat: repeat || null,
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[58] flex items-end justify-center bg-obsidian/70 px-4 py-6 sm:items-center">
      <form onSubmit={save} className="w-full max-w-md border border-cyan-glow/40 bg-[rgba(8,16,28,0.94)] p-5 backdrop-blur-md">
        <p className="font-display text-[10px] tracking-[0.28em] text-cyan-glow">REVISE DIRECTIVE</p>
        <label className="mt-4 block text-[10px] tracking-[0.16em] text-dim" htmlFor="edit-title">
          TITLE
        </label>
        <input id="edit-title" value={title} maxLength={180} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full border border-cyan-glow/30 bg-black/40 px-3 py-2 text-ink outline-none" />
        <label className="mt-3 block text-[10px] tracking-[0.16em] text-dim" htmlFor="edit-when">
          TIME
        </label>
        <input id="edit-when" type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="mt-1 w-full border border-cyan-glow/30 bg-black/40 px-3 py-2 text-ink outline-none" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-[10px] tracking-[0.16em] text-dim" htmlFor="edit-priority">
            PRIORITY
            <select id="edit-priority" value={priority} onChange={(event) => setPriority(event.target.value as Priority)} className="mt-1 w-full border border-cyan-glow/30 bg-black/40 px-2 py-2 text-ink outline-none">
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="ROUTINE">ROUTINE</option>
            </select>
          </label>
          <label className="text-[10px] tracking-[0.16em] text-dim" htmlFor="edit-repeat">
            REPEAT
            <select id="edit-repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as RepeatRule | '')} className="mt-1 w-full border border-cyan-glow/30 bg-black/40 px-2 py-2 text-ink outline-none">
              <option value="">ONCE</option>
              <option value="daily">EVERY DAY</option>
              <option value="weekdays">WEEKDAYS</option>
              <option value="weekly">EVERY WEEK</option>
            </select>
          </label>
        </div>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="min-h-11 flex-1 bg-cyan-glow font-display text-[11px] tracking-[0.18em] text-obsidian">
            SAVE
          </button>
          <button type="button" onClick={closeEditor} className="min-h-11 flex-1 border border-cyan-glow/30 font-display text-[11px] tracking-[0.18em] text-cyan-glow">
            CLOSE
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
