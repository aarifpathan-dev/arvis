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
      <span className={cn('reactor-ticks absolute inset-0', !reduce && 'animate-spin-slow', pressure === 'threat' && 'opacity-100')} />
      <span
        className={cn(
          'absolute inset-2 rounded-full border-2',
          pressure === 'threat' ? 'border-amber-glow' : 'border-cyan-glow/70',
          !reduce && (pressure === 'threat' ? 'animate-spin-fast' : 'animate-spin-rev'),
        )}
      />
      <span className={cn('absolute inset-7 rounded-full border border-gold-glow/90', !reduce && 'animate-spin-slow')} />
      <span className={cn('reactor-core absolute inset-12 sm:inset-14', (live || speaking) && 'reactor-core-live', speaking && 'scale-110 transition-transform duration-300')} />
      {!reduce &&
        Array.from({ length: 8 }, (_, index) => (
          <motion.span
            key={index}
            className="absolute top-1/2 left-1/2 h-2 w-3 origin-center bg-cyan-glow"
            animate={{ rotate: index * 45, y: -86, opacity: awake ? 0.9 : 0.35 }}
            transition={{ duration: 0.2 }}
          />
        ))}
      <Mic className="relative z-10 text-obsidian" size={18} aria-hidden />
    </button>
  );
}
