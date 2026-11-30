import { synthesizeSpeech } from '../server/speech.ts';

interface SpeechRequest {
  method?: string;
  body?: unknown;
}

interface SpeechResponse {
  status: (code: number) => SpeechResponse;
  setHeader: (name: string, value: string) => SpeechResponse;
  send: (body: Buffer) => void;
  json: (body: unknown) => void;
}

export default async function handler(req: SpeechRequest, res: SpeechResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false });
    return;
  }
  const record = req.body && typeof req.body === 'object' ? (req.body as { text?: unknown }) : {};
  const text = typeof record.text === 'string' ? record.text : '';
  try {
    const audio = await synthesizeSpeech(text);
    res.status(200).setHeader('Content-Type', 'audio/mpeg').setHeader('Cache-Control', 'no-store').send(audio);
  } catch {
    res.status(502).json({ ok: false });
  }
}
