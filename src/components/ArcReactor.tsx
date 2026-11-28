import { Mic } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { cn } from '../lib/cn.ts';

export function ArcReactor({
  phase,
  pressure = 'nominal',
  onClick,
}: {
  phase: 'off' | 'standby' | 'follow';
  pressure?: 'clear' | 'nominal' | 'threat';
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
      className="relative grid size-44 place-items-center sm:size-52"
    >
      {awake && <span className="absolute -inset-3 rounded-full bg-rose-glow/10 blur-md" />}
      <span
        className={cn(
          'absolute inset-1 rounded-full border',
          pressure === 'threat' ? 'border-amber-glow' : 'border-cyan-glow/40',
          !reduce && (pressure === 'threat' ? 'animate-spin-fast' : pressure === 'clear' ? 'animate-spin-calm' : 'animate-spin-slow'),
        )}
      />
      <span
        className={cn(
          'absolute inset-5 rounded-full border border-dashed border-cyan-glow/50',
          !reduce && (pressure === 'clear' ? 'animate-spin-calm' : 'animate-spin-rev'),
        )}
      />
      <span className={cn('absolute inset-9 rounded-full border', live ? 'border-rose-glow' : 'border-amber-glow/80')} />
      <span
        className={cn(
          'absolute inset-14 rounded-full bg-cyan-glow/10 shadow-[0_0_36px_rgba(0,240,255,0.35)]',
          live && 'bg-rose-glow/20 shadow-[0_0_42px_rgba(255,183,213,0.55)]',
          speaking && 'scale-125 bg-rose-glow/30 shadow-[0_0_56px_rgba(255,183,213,0.75)] transition-transform duration-300',
          awake && !live && !speaking && 'shadow-[0_0_28px_rgba(0,240,255,0.28)]',
        )}
      />
      {!reduce &&
        Array.from({ length: 12 }, (_, index) => (
          <motion.span
            key={index}
            className={cn('absolute top-1/2 left-1/2 w-px origin-center', live ? 'bg-rose-glow' : 'bg-cyan-glow')}
            style={{ height: 14 }}
            animate={{
              rotate: index * 30,
              y: -72,
              scaleY: live ? [0.35, 1.35, 0.5] : awake ? 0.7 : 0.45,
              opacity: live ? 1 : awake ? 0.7 : 0.35,
            }}
            transition={live ? { duration: 0.7, repeat: Infinity, delay: index * 0.04, ease: 'easeInOut' } : { duration: 0.2 }}
          />
        ))}
      <Mic className={cn('relative z-10', live ? 'text-rose-glow' : 'text-cyan-glow')} size={22} aria-hidden />
    </button>
  );
}
