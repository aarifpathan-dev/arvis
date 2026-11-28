import { useEffect, useRef, useState } from 'react';
import { useCommandHotkey } from '../hooks/useCommandHotkey.ts';
import { useSophie } from '../hooks/useVoiceCapture.ts';
import { unlockAudio } from '../lib/audio.ts';
import { callsign } from '../lib/callsign.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { speakLine } from '../lib/speech.ts';
import { cn } from '../lib/cn.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import { ArcReactor } from './ArcReactor.tsx';
import { CornerMarks } from './HudFrame.tsx';

function greetings(): string[] {
  const name = callsign();
  return [`Hello ${name}. I'm here.`, `Yes ${name}, I'm listening.`, `Of course, ${name}. What can I do for you?`];
}

export function CommandDeck() {
  const { submitCommand, submitting, announce, pressure, muted } = useCommandCenter();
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

  const toggleRef = useRef(voice.toggle);
  toggleRef.current = voice.toggle;
  useEffect(() => {
    const arm = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('button')) return;
      toggleRef.current();
    };
    window.addEventListener('pointerdown', arm, { once: true });
    return () => window.removeEventListener('pointerdown', arm);
  }, []);

  const caption =
    voice.phase === 'follow' ? 'I AM WITH YOU, SIR.' : voice.phase === 'standby' ? 'LISTENING FOR HEY SOPHIE' : 'TAP ONCE. THEN SAY HEY SOPHIE.';

  return (
    <section className="hud-sweep hud-sheen relative border border-cyan-glow/40 bg-[rgba(6,12,22,0.72)] p-3 shadow-[inset_0_1px_0_rgba(0,240,255,0.35),0_0_32px_rgba(0,240,255,0.08)] backdrop-blur-md sm:p-5">
      <CornerMarks />
      <div className="grid items-center gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex justify-center">
          <ArcReactor
            phase={voice.phase}
            pressure={pressure}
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
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-[10px] tracking-[0.32em] text-cyan-glow">SOPHIE // VOICE LINK</p>
            <span className={cn('size-2 rounded-full', voice.armed ? 'bg-rose-glow shadow-[0_0_10px_#ffb7d5]' : 'bg-dim')} />
          </div>
          <p className="mt-1 text-[11px] tracking-[0.14em] text-rose-glow">{caption}</p>
          <div className="mt-3 flex h-6 items-end gap-1" aria-hidden>
            {Array.from({ length: 12 }, (_, index) => (
              <span
                key={index}
                className={cn('w-1 bg-cyan-glow/80', voice.armed ? 'sophie-bar h-5' : 'h-1 bg-cyan-glow/30')}
                style={voice.armed ? { animationDelay: `${index * 0.08}s` } : undefined}
              />
            ))}
          </div>
          {voice.transcript && <p className="mt-2 text-sm text-ink">“{voice.transcript}”</p>}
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
            <div className={cn('flex items-stretch border bg-black/45', voice.phase === 'follow' ? 'border-rose-glow/70' : 'border-cyan-glow/40')}>
              <span className="grid place-items-center px-3 text-rose-glow" aria-hidden>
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
          <p className="mt-2 text-[11px] leading-5 text-dim">
            Say <span className="text-rose-glow">Hey Sophie</span>. She stays in the conversation, remembers the last order, and steps back when you say that will be all.
          </p>
        </div>
      </div>
    </section>
  );
}
