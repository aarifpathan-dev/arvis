import { useRef, useState } from 'react';
import { useCommandHotkey } from '../hooks/useCommandHotkey.ts';
import { useVoiceCapture } from '../hooks/useVoiceCapture.ts';
import { unlockAudio } from '../lib/audio.ts';
import { requestNotificationPermission } from '../lib/notifications.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';
import { ArcReactor } from './ArcReactor.tsx';
import { CornerMarks } from './HudFrame.tsx';

export function CommandDeck() {
  const { submitCommand, submitting, announce, pressure } = useCommandCenter();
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

  const voice = useVoiceCapture((text, isFinal) => {
    setDraft(text);
    if (isFinal) commit(text);
  });

  return (
    <section className="relative border border-cyan-glow/35 bg-[rgba(8,16,28,0.6)] p-3 backdrop-blur-md sm:p-5">
      <CornerMarks />
      <div className="grid items-center gap-4 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex justify-center">
          <ArcReactor
            listening={voice.listening}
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
          <p className="font-display text-[10px] tracking-[0.32em] text-cyan-glow">COMMAND UPLINK</p>
          <p className="mt-1 text-[11px] tracking-[0.14em] text-dim">{voice.listening ? 'LISTENING' : 'VOICE OR TEXT'}</p>
          <form
            className="mt-3"
            onSubmit={(event) => {
              event.preventDefault();
              voice.stop();
              commit(draft);
            }}
          >
            <label className="sr-only" htmlFor="command-input">
              A.R.V.I.S. command input
            </label>
            <div className="flex items-stretch border border-cyan-glow/40 bg-black/45">
              <span className="grid place-items-center px-3 text-amber-glow" aria-hidden>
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
                placeholder="Remind me to check server logs tomorrow at 6 PM"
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
            Press <kbd className="border border-cyan-glow/30 px-1 text-cyan-glow">/</kbd> or{' '}
            <kbd className="border border-cyan-glow/30 px-1 text-cyan-glow">Ctrl/Cmd+K</kbd> to focus. Prefix a line with{' '}
            <span className="text-ink">habit</span> to add a protocol.
          </p>
        </div>
      </div>
    </section>
  );
}
