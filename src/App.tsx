import { AlertModal } from './components/AlertModal.tsx';
import { CommandDeck } from './components/CommandDeck.tsx';
import { DayCycleBar } from './components/DayCycleBar.tsx';
import { DebriefCard } from './components/DebriefCard.tsx';
import { FocusProtocol } from './components/FocusProtocol.tsx';
import { HabitMatrix } from './components/HabitMatrix.tsx';
import { HudBanner } from './components/HudBanner.tsx';
import { MissionPanel } from './components/MissionPanel.tsx';
import { Dossier, HoldCard, WeeklyCard } from './components/PresenceCards.tsx';
import { TaskQueue } from './components/TaskQueue.tsx';
import { TelemetryBar } from './components/TelemetryBar.tsx';
import { CommandProvider } from './state/CommandProvider.tsx';
import { useCommandCenter } from './state/useCommandCenter.ts';

function CommandCenterView() {
  const { mode } = useCommandCenter();
  return (
    <div className="relative min-h-dvh overflow-hidden px-3 py-3 sm:px-5 sm:py-5">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,240,255,0.16),transparent_42%),radial-gradient(ellipse_at_bottom_right,rgba(255,183,213,0.12),transparent_36%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_3px,rgba(0,240,255,0.035)_4px)]" />
      <div className="pointer-events-none fixed inset-3 z-40 hidden md:block" aria-hidden>
        <span className="absolute top-0 left-0 h-8 w-8 border-t border-l border-cyan-glow/40" />
        <span className="absolute top-0 right-0 h-8 w-8 border-t border-r border-cyan-glow/40" />
        <span className="absolute bottom-0 left-0 h-8 w-8 border-b border-l border-cyan-glow/40" />
        <span className="absolute right-0 bottom-0 h-8 w-8 border-r border-b border-cyan-glow/40" />
      </div>
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <TelemetryBar />
        <DayCycleBar />
        <HudBanner />
        <CommandDeck />
        <MissionPanel />
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.85fr)]">
          <TaskQueue />
          <HabitMatrix />
        </div>
        <footer className="pb-2 text-center font-display text-[9px] tracking-[0.28em] text-dim">
          PERSONAL OPS CHANNEL · OFFLINE CAPABLE · {mode === 'cloud' ? 'CLOUD UPLINK' : 'LOCAL CORE'}
        </footer>
      </main>
      <AlertModal />
      <FocusProtocol />
      <DebriefCard />
      <HoldCard />
      <Dossier />
      <WeeklyCard />
    </div>
  );
}

export default function App() {
  return (
    <CommandProvider>
      <CommandCenterView />
    </CommandProvider>
  );
}
