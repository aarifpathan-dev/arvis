import { callsign } from '../lib/callsign.ts';
import { debriefClock } from '../lib/daycycle.ts';
import { useCommandCenter } from '../state/useCommandCenter.ts';

export function DayCycleBar() {
  const { debriefAt, setDebriefClock, spokenName, setSpokenName } = useCommandCenter();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-cyan-glow/20 bg-black/30 px-3 py-2 text-[10px] tracking-[0.14em] text-dim">
      <p>QUIET 23:00–07:00 · VOICE HELD</p>
      <label className="flex items-center gap-2">
        CALL ME
        <input
          value={spokenName === 'Sir' ? '' : spokenName}
          placeholder={callsign()}
          maxLength={24}
          onChange={(event) => setSpokenName(event.target.value)}
          className="w-28 border border-gold-glow/40 bg-transparent px-2 py-1 text-gold-glow placeholder:text-dim"
        />
      </label>
      <label className="flex items-center gap-2">
        DEBRIEF
        <input
          type="time"
          value={debriefAt || debriefClock()}
          onChange={(event) => setDebriefClock(event.target.value)}
          className="border border-cyan-glow/30 bg-transparent px-2 py-1 text-cyan-glow"
        />
      </label>
    </div>
  );
}
