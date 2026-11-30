import { playSpeechBuffer, stopSpeechPlayback } from './audio.ts';
import { callsign } from './callsign.ts';

// Softer female voices first. "Natural" is not enough: Windows Aria is natural and still sounds bold.
const SWEET_NAMES = ['ana', 'jenny', 'sonia', 'libby', 'neerja', 'swara', 'natasha', 'michelle', 'samantha', 'karen', 'moira', 'fiona', 'tessa', 'veena', 'heera', 'hazel', 'serena', 'allison', 'susan', 'zira'] as const;
const BOLD = /\b(aria|guy|davis|andrew|brian|christopher|eric|roger|steffan|tony|david|mark|george|daniel|fred|ravi|ryan|brandon|james|thomas)\b/i;

let speaking = false;

function rankedVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;
  return (
    pool
      .map((voice) => {
        const name = voice.name.toLowerCase();
        const lang = voice.lang.toLowerCase();
        const sweetAt = SWEET_NAMES.findIndex((token) => new RegExp(`\\b${token}\\b`, 'i').test(name));
        let score = lang.startsWith('en') ? 4 : 0;
        if (sweetAt >= 0) score += 80 - sweetAt;
        if (/english female|uk english female/.test(name)) score += 74;
        if (/\bfemale\b|\bwoman\b/.test(name)) score += 10;
        if (/\bmale\b/.test(name)) score -= 40;
        if (BOLD.test(name)) score -= 60;
        return { voice, score };
      })
      .sort((left, right) => right.score - left.score)[0]?.voice ?? null
  );
}

function delivery(voice: SpeechSynthesisVoice | null): { rate: number; pitch: number; volume: number } {
  const name = voice?.name.toLowerCase() ?? '';
  if (/\b(aria|zira|david|guy|mark)\b/.test(name)) {
    return { rate: 0.9, pitch: 1.48, volume: 0.66 };
  }
  return { rate: 0.94, pitch: 1.2, volume: 0.72 };
}

export function isSpeaking(): boolean {
  return speaking;
}

function markSpeaking(active: boolean): void {
  speaking = active;
  window.dispatchEvent(new Event(active ? 'arvis-speech-start' : 'arvis-speech-end'));
}

export function unlockSpeech(): void {
  if (typeof speechSynthesis === 'undefined') return;
  try {
    const probe = new SpeechSynthesisUtterance(' ');
    probe.volume = 0;
    speechSynthesis.speak(probe);
  } catch {
    // Speech can stay locked until the next tap.
  }
}

let generation = 0;

function speakDevice(phrase: string, mine: number): void {
  if (typeof speechSynthesis === 'undefined') {
    if (mine === generation) markSpeaking(false);
    return;
  }
  const speak = () => {
    const voice = rankedVoice(speechSynthesis.getVoices());
    const tone = delivery(voice);
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = voice?.lang ?? 'en-US';
    utterance.rate = tone.rate;
    utterance.pitch = tone.pitch;
    utterance.volume = tone.volume;
    if (voice) utterance.voice = voice;
    utterance.onstart = () => {
      if (mine === generation) markSpeaking(true);
    };
    utterance.onend = () => {
      if (mine === generation) markSpeaking(false);
    };
    utterance.onerror = () => {
      if (mine === generation) markSpeaking(false);
    };
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  };
  if (speechSynthesis.getVoices().length === 0) {
    speechSynthesis.addEventListener('voiceschanged', speak, { once: true });
    speechSynthesis.getVoices();
    return;
  }
  speak();
}

export function speakLine(phrase: string): void {
  const text = phrase.trim();
  if (!text) return;
  const mine = ++generation;
  stopSpeechPlayback();
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  markSpeaking(true);
  void (async () => {
    try {
      const response = await fetch('/api/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 500) }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok || mine !== generation) throw new Error('shared voice');
      const bytes = await response.arrayBuffer();
      if (mine !== generation) return;
      await playSpeechBuffer(bytes);
      if (mine === generation) markSpeaking(false);
    } catch {
      if (mine !== generation) return;
      speakDevice(text, mine);
    }
  })();
}

export function speakReminder(title: string): void {
  speakLine(`Hello ${callsign()}. Just a gentle reminder for you. ${title}.`);
}
