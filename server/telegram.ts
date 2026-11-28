function isConfigured(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.includes('your-') && !trimmed.includes('your_');
}

export async function callerAllowed(authorization: string | undefined): Promise<boolean> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!isConfigured(supabaseUrl) || !isConfigured(anonKey)) return true;
  if (!authorization?.startsWith('Bearer ')) return false;
  const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
    headers: { Authorization: authorization, apikey: anonKey },
  });
  return response.ok;
}

export async function sendTelegramMessage(text: string): Promise<{ ok: boolean; skipped?: boolean }> {
  const token = process.env.TELEGRAM_BOT_TOKEN || process.env.VITE_TELEGRAM_BOT_TOKEN || '';
  const chatId = process.env.TELEGRAM_CHAT_ID || process.env.VITE_TELEGRAM_CHAT_ID || '';
  const message = text.trim().slice(0, 400);
  if (!token || !chatId || !message) return { ok: false, skipped: true };
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
  });
  return { ok: response.ok };
}

export function readText(body: unknown): string {
  if (typeof body === 'string') {
    try {
      return readText(JSON.parse(body) as unknown);
    } catch {
      return '';
    }
  }
  if (body && typeof body === 'object' && 'text' in body) {
    const text = (body as { text?: unknown }).text;
    return typeof text === 'string' ? text : '';
  }
  return '';
}
