import { sendTelegramMessage } from '../server/telegram.ts';

interface PulseRequest {
  method?: string;
}

interface PulseResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

interface DueTask {
  id?: unknown;
  title?: unknown;
  reminder_at?: unknown;
  pinged_at?: unknown;
}

function configured(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.includes('your-') && !trimmed.includes('your_');
}

export default async function handler(req: PulseRequest, res: PulseResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ ok: false });
    return;
  }
  const url = process.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!configured(url) || !configured(key)) {
    res.status(200).json({ ok: true, skipped: true });
    return;
  }
  const now = new Date();
  const start = new Date(now.getTime() - 15 * 60 * 1000).toISOString();
  const end = now.toISOString();
  const response = await fetch(
    `${url}/rest/v1/tasks?completed=eq.false&reminder_at=gte.${encodeURIComponent(start)}&reminder_at=lte.${encodeURIComponent(end)}&select=id,title,reminder_at,pinged_at`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  );
  if (!response.ok) {
    res.status(200).json({ ok: false, skipped: true });
    return;
  }
  const rows: unknown = await response.json();
  const due = Array.isArray(rows) ? (rows as DueTask[]) : [];
  let sent = 0;
  for (const row of due) {
    const id = typeof row.id === 'string' ? row.id : '';
    const title = typeof row.title === 'string' ? row.title : '';
    const reminder = typeof row.reminder_at === 'string' ? row.reminder_at : '';
    const pinged = typeof row.pinged_at === 'string' ? row.pinged_at : '';
    if (!id || !title || !reminder || pinged === reminder) continue;
    const result = await sendTelegramMessage(`A.R.V.I.S. // ${title}`);
    if (!result.ok) continue;
    sent += 1;
    await fetch(`${url}/rest/v1/tasks?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ pinged_at: reminder }),
    });
  }
  res.status(200).json({ ok: true, sent });
}
