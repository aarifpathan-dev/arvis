import { Mic } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../lib/cn.ts';

export function ArcReactor({
  listening,
  pressure = 'nominal',
  onClick,
}: {
  listening: boolean;
  pressure?: 'clear' | 'nominal' | 'threat';
  onClick: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={listening}
      aria-label={listening ? 'Stop voice capture' : 'Start voice capture'}
      className="relative grid size-44 place-items-center sm:size-52"
    >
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
      <span className="absolute inset-9 rounded-full border border-amber-glow/80" />
      <span
        className={cn(
          'absolute inset-14 rounded-full bg-cyan-glow/10 shadow-[0_0_36px_rgba(0,240,255,0.35)]',
          listening && 'bg-amber-glow/15 shadow-[0_0_40px_rgba(255,170,0,0.45)]',
        )}
      />
      {!reduce &&
        Array.from({ length: 12 }, (_, index) => (
          <motion.span
            key={index}
            className={cn('absolute top-1/2 left-1/2 w-px origin-center', listening ? 'bg-amber-glow' : 'bg-cyan-glow')}
            style={{ height: 14 }}
            animate={{
              rotate: index * 30,
              y: -72,
              scaleY: listening ? [0.35, 1.35, 0.5] : 0.45,
              opacity: listening ? 1 : 0.4,
            }}
            transition={listening ? { duration: 0.55, repeat: Infinity, delay: index * 0.04, ease: 'easeInOut' } : { duration: 0.2 }}
          />
        ))}
      <Mic className={cn('relative z-10', listening ? 'text-amber-glow' : 'text-cyan-glow')} size={22} aria-hidden />
    </button>
  );
}
