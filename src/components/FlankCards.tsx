import { useNow } from '../hooks/useNow.ts';
import { cn } from '../lib/cn.ts';
import { todayStats } from '../lib/tasks.ts';
import { formatCountdown, streakCount } from '../lib/time.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

function Spark({ seed }: { seed: number }) {
  const points = Array.from({ length: 16 }, (_, index) => {
    const y = 28 - ((Math.sin(seed + index * 0.7) + 1) * 10 + (index % 4));
    return `${index * 8},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 120 36" className="mt-3 h-9 w-full" aria-hidden>
      <polyline fill="none" stroke="#3cf0ff" strokeWidth="1.4" points={points} />
    </svg>
  );
}

function Card({ label, unit, value, detail, seed }: { label: string; unit: string; value: string; detail: string; seed: number }) {
  return (
    <article className="hud-card px-4 py-3">
      <div className="flex items-center justify-between text-[10px] tracking-[0.22em] text-cyan-glow/80">
        <span>{label}</span>
        <span>{unit}</span>
      </div>
      <p className={cn('mt-2 font-display tracking-wide text-cyan-glow', value.length > 6 ? 'text-2xl' : 'text-3xl')}>{value}</p>
      <p className="text-[10px] tracking-[0.16em] text-dim">{detail}</p>
      <Spark seed={seed} />
    </article>
  );
}

function Gauge({ value, label }: { value: number; label: string }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;
  return (
    <article className="hud-card flex items-center gap-3 px-4 py-3">
      <svg viewBox="0 0 72 72" className="size-20 shrink-0" aria-hidden>
        <circle cx="36" cy="36" r={radius} fill="none" stroke="rgba(60,240,255,0.16)" strokeWidth="4" />
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke="#3cf0ff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 36 36)"
        />
        <text x="36" y="40" textAnchor="middle" fill="#3cf0ff" fontSize="13" fontFamily="Orbitron, sans-serif">
          {value}%
        </text>
      </svg>
      <div>
        <p className="text-[10px] tracking-[0.22em] text-cyan-glow/80">NEXT UP</p>
        <p className="mt-1 text-sm text-ink">{label}</p>
      </div>
    </article>
  );
}

export function LeftFlank() {
  const now = useNow();
  const { tasks, habits } = useCommandCenter();
  const stats = todayStats(tasks, now);
  const open = tasks.filter((task) => !task.completed).length;
  const best = habits.reduce((top, habit) => Math.max(top, streakCount(habit.completions, now)), 0);
  return (
    <div className="grid gap-3">
      <Card label="TODAY" unit="%" value={stats.total === 0 ? '—' : `${stats.pct}%`} detail="CLOSED / DUE TODAY" seed={stats.pct} />
      <Card label="OPEN" unit="#" value={String(open).padStart(2, '0')} detail="ACTIVE MISSIONS" seed={open + 2} />
      <Card label="STREAK" unit="D" value={String(best).padStart(2, '0')} detail="BEST PROTOCOL RUN" seed={best + 4} />
    </div>
  );
}

export function RightFlank() {
  const now = useNow();
  const { tasks } = useCommandCenter();
  const stats = todayStats(tasks, now);
  const open = tasks.filter((task) => !task.completed);
  const next = [...open].sort((a, b) => {
    if (!a.due_at) return 1;
    if (!b.due_at) return -1;
    return new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
  })[0];
  const countdown = next ? formatCountdown(next.due_at, now) : null;
  const critical = open.filter((task) => task.priority === 'CRITICAL').length;
  const high = open.filter((task) => task.priority === 'HIGH').length;
  return (
    <div className="grid gap-3">
      <Gauge value={stats.pct} label={next ? next.title : 'Board clear'} />
      <Card label="CRITICAL" unit="!" value={String(critical).padStart(2, '0')} detail={`${high} HIGH BESIDE THEM`} seed={critical + 6} />
      <Card label="CLOCK" unit="T" value={countdown && countdown.label !== 'OPEN' ? countdown.label : '—'} detail={countdown?.caption ?? 'NO TIMER ARMED'} seed={8} />
    </div>
  );
}
