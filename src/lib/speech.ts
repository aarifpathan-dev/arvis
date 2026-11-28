const FEMALE = /female|woman|zira|samantha|victoria|karen|moira|veena|aria|jenny|libby|fiona|susan|serena|allison/i;
const MALE = /male|david|daniel|ravi|alex|fred|aaron|george/i;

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
        if (lang.includes('-in') || lang.includes('_in')) score += 3;
        if (FEMALE.test(name)) score += 6;
        if (MALE.test(name)) score -= 5;
        return { voice, score };
      })
      .sort((left, right) => right.score - left.score)[0]?.voice ?? null
  );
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
    utterance.lang = 'en-IN';
    utterance.rate = 0.95;
    utterance.pitch = 1.12;
    const voice = rankedVoice(speechSynthesis.getVoices());
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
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
  speakLine(`Reminder. ${title}`);
}
