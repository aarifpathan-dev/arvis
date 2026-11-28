import { useState, type FormEvent } from 'react';
import { CornerMarks } from './HudFrame.tsx';

export function AuthGate({
  busy,
  error,
  info,
  onSignIn,
  onSignUp,
}: {
  busy: boolean;
  error: string | null;
  info: string | null;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onSignIn(email, password);
  };

  return (
    <div className="grid min-h-dvh place-items-center px-4 py-8">
      <form onSubmit={submit} className="relative w-full max-w-md border border-cyan-glow/40 bg-[rgba(8,16,28,0.82)] p-5 backdrop-blur-md">
        <CornerMarks />
        <p className="font-display text-sm tracking-[0.32em] text-cyan-glow">A.R.V.I.S.</p>
        <h1 className="mt-2 font-display text-lg tracking-[0.18em] text-ink">IDENTITY CHECK</h1>
        <p className="mt-2 text-xs leading-5 text-dim">Cloud uplink detected. Authenticate to sync directives to your private board.</p>
        <label className="mt-5 block text-[10px] tracking-[0.22em] text-dim" htmlFor="identity-email">
          EMAIL
        </label>
        <input
          id="identity-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full border border-cyan-glow/30 bg-black/40 px-3 py-3 text-ink outline-none"
        />
        <label className="mt-4 block text-[10px] tracking-[0.22em] text-dim" htmlFor="identity-pass">
          PASSPHRASE
        </label>
        <input
          id="identity-pass"
          type="password"
          autoComplete="current-password"
          required
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full border border-cyan-glow/30 bg-black/40 px-3 py-3 text-ink outline-none"
        />
        {error && <p className="mt-3 text-xs text-amber-glow">{error}</p>}
        {info && <p className="mt-3 text-xs text-cyan-glow">{info}</p>}
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button type="submit" disabled={busy} className="min-h-11 bg-cyan-glow px-3 font-display text-[11px] tracking-[0.18em] text-obsidian disabled:opacity-50">
            {busy ? 'LINKING' : 'ENGAGE'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onSignUp(email, password)}
            className="min-h-11 border border-amber-glow/70 px-3 font-display text-[11px] tracking-[0.18em] text-amber-glow disabled:opacity-50"
          >
            CREATE IDENTITY
          </button>
        </div>
      </form>
    </div>
  );
}
