export async function pushTelegram(text: string, accessToken?: string | null): Promise<void> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    await fetch('/api/telegram', {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: text.slice(0, 400) }),
    });
  } catch {
    // Telegram is an optional channel.
  }
}
