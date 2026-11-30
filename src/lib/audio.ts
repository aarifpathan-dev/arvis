let context: AudioContext | null = null;

function audioConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const webkit = (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return window.AudioContext ?? webkit ?? null;
}

let speechSource: AudioBufferSourceNode | null = null;

export function stopSpeechPlayback(): void {
  try {
    speechSource?.stop();
  } catch {
    // The buffer already finished.
  }
  speechSource = null;
}

export async function playSpeechBuffer(bytes: ArrayBuffer): Promise<void> {
  unlockAudio();
  if (!context) throw new Error('Audio is locked.');
  const buffer = await context.decodeAudioData(bytes.slice(0));
  stopSpeechPlayback();
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  speechSource = source;
  await new Promise<void>((resolve, reject) => {
    source.onended = () => {
      if (speechSource === source) speechSource = null;
      resolve();
    };
    try {
      source.start();
    } catch (error) {
      reject(error instanceof Error ? error : new Error('Playback failed.'));
    }
  });
}

export function unlockAudio(): void {
  const Ctor = audioConstructor();
  if (!Ctor) return;
  if (!context) context = new Ctor();
  if (context.state === 'suspended') void context.resume();
}

export function playChime(): void {
  unlockAudio();
  if (!context) return;
  const audio = context;
  const now = audio.currentTime;

  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.72, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
  master.connect(audio.destination);

  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420, now);
  filter.frequency.exponentialRampToValueAtTime(3200, now + 0.12);
  filter.frequency.exponentialRampToValueAtTime(880, now + 0.9);
  filter.Q.setValueAtTime(0.7, now);
  filter.connect(master);

  const strike = (frequency: number, offset: number, duration: number, type: OscillatorType, level: number) => {
    const start = now + offset;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(filter);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  };

  strike(523.25, 0, 0.55, 'sawtooth', 0.55);
  strike(659.25, 0.02, 0.5, 'square', 0.28);
  strike(1046.5, 0.18, 0.7, 'triangle', 0.42);
  strike(1568, 0.34, 0.55, 'square', 0.22);
  strike(2093, 0.52, 0.4, 'sine', 0.16);
}

