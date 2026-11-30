import type { ReactNode } from 'react';
import { cn } from '../lib/cn.ts';

export function CornerMarks() {
  return (
    <>
      <span className="pointer-events-none absolute top-0 left-0 h-3.5 w-3.5 border-t-2 border-l-2 border-cyan-glow" />
      <span className="pointer-events-none absolute top-0 right-0 h-3.5 w-3.5 border-t-2 border-r-2 border-cyan-glow" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-3.5 w-3.5 border-b-2 border-l-2 border-cyan-glow" />
      <span className="pointer-events-none absolute right-0 bottom-0 h-3.5 w-3.5 border-r-2 border-b-2 border-gold-glow" />
    </>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
  id,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        'jarvis-plate hud-sheen relative border border-cyan-glow/35 p-3 backdrop-blur-md sm:p-4',
        className,
      )}
    >
      <CornerMarks />
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-[11px] tracking-[0.28em] text-cyan-glow">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
