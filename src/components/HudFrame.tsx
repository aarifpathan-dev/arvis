import type { ReactNode } from 'react';
import { cn } from '../lib/cn.ts';

export function CornerMarks() {
  return (
    <>
      <span className="pointer-events-none absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-cyan-glow" />
      <span className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-cyan-glow" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-cyan-glow" />
      <span className="pointer-events-none absolute right-0 bottom-0 h-2.5 w-2.5 border-r border-b border-cyan-glow" />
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
        'hud-sheen relative border border-cyan-glow/30 bg-[rgba(6,12,22,0.78)] p-3 shadow-[inset_0_1px_0_rgba(0,240,255,0.25),0_0_24px_rgba(0,240,255,0.05)] backdrop-blur-md sm:p-4',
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
