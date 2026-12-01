import { AlertModal } from './components/AlertModal.tsx';
import { DayClock } from './components/DayClock.tsx';
import { LeftoverCard } from './components/LeftoverCard.tsx';
import { TaskEditor } from './components/TaskEditor.tsx';
import { CommandDeck } from './components/CommandDeck.tsx';
import { LeftFlank, RightFlank } from './components/FlankCards.tsx';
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
    <div className="relative min-h-dvh overflow-hidden px-3 py-4 sm:px-6 sm:py-5">
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <TelemetryBar />
        <DayCycleBar />
        <HudBanner />
        <div className="grid items-center gap-4 md:grid-cols-[minmax(160px,230px)_minmax(0,1fr)_minmax(160px,230px)]">
          <div className="order-2 md:order-1">
            <LeftFlank />
          </div>
          <div className="order-1 md:order-2">
            <CommandDeck />
          </div>
          <div className="order-3">
            <RightFlank />
          </div>
        </div>
        <DayClock />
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
      <LeftoverCard />
      <TaskEditor />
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
