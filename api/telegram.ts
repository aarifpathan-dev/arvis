import { callerAllowed, readText, sendTelegramMessage } from '../server/telegram.ts';

interface NotifyRequest {
  method?: string;
  body?: unknown;
  headers: { authorization?: string | string[] };
}

interface NotifyResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: NotifyRequest, res: NotifyResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false });
    return;
  }
  const header = req.headers.authorization;
  const authorization = Array.isArray(header) ? header[0] : header;
  if (!(await callerAllowed(authorization))) {
    res.status(401).json({ ok: false });
    return;
  }
  const result = await sendTelegramMessage(readText(req.body));
  res.status(200).json(result);
}
