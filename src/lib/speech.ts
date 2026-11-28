import { callsign } from './callsign.ts';

const SWEET = /samantha|victoria|moira|fiona|karen|serena|allison|hazel|libby|susan|veena|heera|neerja|swara|aria|jenny|natural|neural/i;
const HARSH = /zira|david|mark|ravi|george|daniel|fred/i;
const FEMALE = /female|woman/i;
const MALE = /\bmale\b/i;

let speaking = false;

function rankedVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'));
  const pool = english.length > 0 ? english : voices;
  return (
    pool
      .map((voice) => {
        const name = voice.name.toLowerCase();
        const lang = voice.lang.toLowerCase();
        let score = 0;
        if (lang.startsWith('en')) score += 2;
        if (lang.includes('-us') || lang.includes('-in') || lang.includes('-au')) score += 4;
        if (lang.includes('-gb') || lang.includes('-uk')) score += 3;
        if (SWEET.test(name)) score += 8;
        if (FEMALE.test(name)) score += 4;
        if (HARSH.test(name)) score -= 8;
        if (MALE.test(name)) score -= 6;
        return { voice, score };
      })
      .sort((left, right) => right.score - left.score)[0]?.voice ?? null
  );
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

export function speakLine(phrase: string): void {
  if (typeof speechSynthesis === 'undefined' || phrase.trim().length === 0) return;
  const speak = () => {
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = 'en-US';
    utterance.rate = 0.86;
    utterance.pitch = 1.26;
    utterance.volume = 0.8;
    const voice = rankedVoice(speechSynthesis.getVoices());
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.onstart = () => markSpeaking(true);
    utterance.onend = () => markSpeaking(false);
    utterance.onerror = () => markSpeaking(false);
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

export function speakReminder(title: string): void {
  speakLine(`Hello ${callsign()}. Just a gentle reminder for you. ${title}.`);
}
