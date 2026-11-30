import { useRef, useState } from 'react';
import { useNow } from '../hooks/useNow.ts';
import { useCommandHotkey } from '../hooks/useCommandHotkey.ts';
import { useSophie } from '../hooks/useVoiceCapture.ts';
import { unlockAudio } from '../lib/audio.ts';
import { callsign } from '../lib/callsign.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { speakLine } from '../lib/speech.ts';
import { todayStats } from '../lib/tasks.ts';
import { cn } from '../lib/cn.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import { ArcReactor } from './ArcReactor.tsx';

function greetings(): string[] {
  const name = callsign();
  return [`Hello ${name}. I'm here.`, `Yes ${name}, I'm listening.`, `Of course, ${name}. What can I do for you?`];
}

export function CommandDeck() {
  const now = useNow();
  const { submitCommand, submitting, announce, pressure, muted, tasks } = useCommandCenter();
  const stats = todayStats(tasks, now);
  const inputRef = useRef<HTMLInputElement>(null);
  const history = useRef<string[]>([]);
  const cursor = useRef(-1);
  const [draft, setDraft] = useState('');
  useCommandHotkey(inputRef);

  const commit = (value: string) => {
    const command = value.trim();
    if (!command || submitting) return;
    history.current = [command, ...history.current.filter((entry) => entry !== command)].slice(0, 20);
    cursor.current = -1;
    setDraft('');
    void submitCommand(command);
  };

  const voice = useSophie({
    onCommand: (text) => submitCommand(text),
    onWake: () => {
      const options = greetings();
      const line = options[Math.floor(Math.random() * options.length)] ?? `Hello ${callsign()}. I'm here.`;
      announce(line);
      if (!muted) speakLine(line);
    },
    onBlocked: () => announce('Sophie needs the microphone, Sir. Allow it, then tap the core again.'),
  });

  const caption =
    voice.phase === 'follow' ? 'I AM WITH YOU, SIR.' : voice.phase === 'standby' ? 'LISTENING FOR HEY SOPHIE' : 'TAP ONCE. THEN SAY HEY SOPHIE.';

  return (
    <section className="mx-auto w-full max-w-xl">
      <p className="text-center text-[10px] tracking-[0.42em] text-cyan-glow/80">SYSTEM REACTOR</p>
      <div className="mt-2 flex justify-center">
          <ArcReactor
            phase={voice.phase}
            pressure={pressure}
            readout={stats.total === 0 ? '—' : `${stats.pct}%`}
            onClick={() => {
              unlockAudio();
              void requestNotificationPermission();
              if (!voice.supported) {
                announce('Voice capture is unavailable in this browser. Type the directive.');
                inputRef.current?.focus();
                return;
              }
              voice.toggle();
            }}
          />
      </div>
      <p className="text-center text-[10px] tracking-[0.28em] text-cyan-glow/70">LOCAL TELEMETRY / {voice.armed ? 'LISTENING' : 'STANDBY'}</p>
      <p className="mt-1 text-center text-[10px] tracking-[0.16em] text-dim">{caption}</p>
      {voice.transcript && <p className="mt-2 text-center text-sm text-ink">“{voice.transcript}”</p>}
      <div>
          <form
            className="mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              commit(draft);
            }}
          >
            <label className="sr-only" htmlFor="command-input">
              A.R.V.I.S. command input
            </label>
            <div className={cn('flex items-stretch border bg-black/45', voice.phase === 'follow' ? 'border-gold-glow/70' : 'border-cyan-glow/40')}>
              <span className="grid place-items-center px-3 text-gold-glow" aria-hidden>
                ❯
              </span>
              <input
                id="command-input"
                ref={inputRef}
                value={draft}
                maxLength={240}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="Hey Sophie, remind me to call Mom at 8"
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                  if (history.current.length === 0) return;
                  event.preventDefault();
                  const next =
                    event.key === 'ArrowUp'
                      ? Math.min(history.current.length - 1, cursor.current + 1)
                      : Math.max(-1, cursor.current - 1);
                  cursor.current = next;
                  setDraft(next === -1 ? '' : (history.current[next] ?? ''));
                }}
                className="min-w-0 flex-1 bg-transparent py-3 text-ink outline-none placeholder:text-dim/70"
              />
              <button
                type="submit"
                disabled={submitting || draft.trim().length === 0}
                className="min-h-11 border-l border-cyan-glow/30 px-4 font-display text-[10px] tracking-[0.18em] text-cyan-glow disabled:opacity-40"
              >
                {submitting ? 'PARSING' : 'EXECUTE'}
              </button>
            </div>
          </form>
          <p className="mt-2 text-center text-[11px] leading-5 text-dim">
            Say <span className="text-cyan-glow">Hey Sophie</span>, then your sentence. She takes it when you pause.
          </p>
      </div>
    </section>
  );
}
