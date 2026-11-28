const NAME = String.raw`s(?:o|a)(?:ph|f|p)(?:ie|ia|y|i)`;
const WAKE = new RegExp(String.raw`\b(?:hey|hi|ok(?:ay)?)\s+${NAME}\b[:,\s-]*(.*)$`, 'i');

export function takeCommand(text: string, followUp: boolean): { heard: boolean; command: string } {
  const match = WAKE.exec(text.trim());
  if (match) return { heard: true, command: (match[1] ?? '').replace(/[?.!]+$/g, '').trim() };
  if (followUp) return { heard: true, command: text.replace(/[?.!]+$/g, '').trim() };
  return { heard: false, command: '' };
}
