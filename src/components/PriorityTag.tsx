import type { Priority } from '../types.ts';
import { cn } from '../lib/cn.ts';

const STYLE: Record<Priority, string> = {
  CRITICAL: 'border-amber-glow/80 text-amber-glow',
  HIGH: 'border-cyan-glow/80 text-cyan-glow',
  ROUTINE: 'border-white/25 text-dim',
};

export function PriorityTag({ priority }: { priority: Priority }) {
  return <span className={cn('border px-1.5 py-0.5 font-display text-[9px] tracking-[0.18em]', STYLE[priority])}>{priority}</span>;
}
