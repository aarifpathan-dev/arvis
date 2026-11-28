import { CornerMarks } from './HudFrame.tsx';

export function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="relative w-full max-w-md border border-cyan-glow/40 bg-obsidian/80 p-6 text-center backdrop-blur-md">
        <CornerMarks />
        <p className="font-display text-lg tracking-[0.35em] text-cyan-glow">A.R.V.I.S.</p>
        <p className="mt-3 text-[11px] tracking-[0.28em] text-dim">ESTABLISHING UPLINK</p>
        <div className="mx-auto mt-5 h-px w-32 bg-cyan-glow/60 shadow-[0_0_12px_#00f0ff]" />
      </div>
    </div>
  );
}
