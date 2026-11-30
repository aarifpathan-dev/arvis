import { Mic } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { cn } from '../lib/cn.ts';

export function ArcReactor({
  phase,
  pressure = 'nominal',
  readout,
  onClick,
}: {
  phase: 'off' | 'standby' | 'follow';
  pressure?: 'clear' | 'nominal' | 'threat';
  readout: string;
  onClick: () => void;
}) {
  const reduce = useReducedMotion();
  const awake = phase !== 'off';
  const live = phase === 'follow';
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    const on = () => setSpeaking(true);
    const off = () => setSpeaking(false);
    window.addEventListener('arvis-speech-start', on);
    window.addEventListener('arvis-speech-end', off);
    return () => {
      window.removeEventListener('arvis-speech-start', on);
      window.removeEventListener('arvis-speech-end', off);
    };
  }, []);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={awake}
      aria-label={awake ? 'Sleep Sophie' : 'Wake Sophie'}
      className="relative mx-auto grid size-64 place-items-center sm:size-80"
    >
      <span className={cn('reactor-ticks absolute inset-0', !reduce && 'animate-spin-slow')} />
      <span className={cn('absolute inset-2 rounded-full border border-cyan-glow/30', pressure === 'threat' && 'border-amber-glow')} />
      <span className={cn('absolute inset-6 rounded-full border-2 border-cyan-glow/70 shadow-[0_0_28px_rgba(60,240,255,0.28)]', !reduce && 'animate-spin-rev')} />
      <span className={cn('absolute inset-12 rounded-full border border-dashed border-cyan-glow/45', !reduce && 'animate-spin-slow')} />
      <span className={cn('absolute inset-[4.6rem] rounded-full border border-cyan-glow/50 sm:inset-24', live && 'border-cyan-glow shadow-[0_0_24px_rgba(60,240,255,0.45)]')} />
      <span
        className={cn(
          'absolute inset-[5.7rem] rounded-full bg-[#031422] shadow-[inset_0_0_28px_rgba(60,240,255,0.28)] sm:inset-[6.6rem]',
          speaking && 'shadow-[inset_0_0_36px_rgba(60,240,255,0.55)]',
        )}
      />
      <span className="relative z-10 px-6 text-center">
        <span className="block text-[9px] tracking-[0.32em] text-cyan-glow/80">TODAY CLOSED</span>
        <span className="mt-1 block font-display text-5xl tracking-wide text-cyan-glow sm:text-6xl">{readout}</span>
        <span className="mt-1 flex items-center justify-center gap-1 text-[9px] tracking-[0.22em] text-dim">
          <Mic size={11} aria-hidden />
          {live ? 'LISTENING' : 'TAP TO SPEAK'}
        </span>
      </span>
    </button>
  );
}
