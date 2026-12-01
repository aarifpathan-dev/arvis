const timers = new Map();

function showNow(item) {
  return self.registration.showNotification('A.R.V.I.S. // DIRECTIVE', {
    body: item.title,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: item.id,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [220, 80, 220, 80, 480],
  });
}

function pingTelegram(item, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch('/api/telegram', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text: `A.R.V.I.S. // ${item.title}`.slice(0, 400) }),
  }).catch(() => undefined);
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'arvis-arm' || !Array.isArray(data.reminders)) return;
  for (const handle of timers.values()) clearTimeout(handle);
  timers.clear();
  const now = Date.now();
  const token = typeof data.token === 'string' ? data.token : '';
  const pending = data.reminders
    .filter((item) => item && typeof item.at === 'number' && typeof item.title === 'string' && typeof item.id === 'string')
    .filter((item) => item.at > now)
    .sort((left, right) => left.at - right.at);
  const Trigger = self.TimestampTrigger;
  if (typeof Trigger === 'function') {
    const scheduled = pending.map((item) =>
      self.registration
        .showNotification('A.R.V.I.S. // DIRECTIVE', {
          body: item.title,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: item.id,
          showTrigger: new Trigger(item.at),
        })
        .then(() => pingLater(item, token))
        .catch(() => showNowLater(item, token)),
    );
    if (typeof event.waitUntil === 'function') event.waitUntil(Promise.all(scheduled));
    return;
  }
  for (const item of pending) showNowLater(item, token);
  const soonest = pending[0];
  if (!soonest || typeof event.waitUntil !== 'function') return;
  const hold = Math.min(soonest.at - now, 4 * 60 * 1000);
  if (hold <= 0) return;
  event.waitUntil(new Promise((resolve) => setTimeout(resolve, hold)));
});

function pingLater(item, token) {
  const delay = item.at - Date.now();
  if (delay <= 0 || delay > 2147483647) return;
  const handle = setTimeout(() => {
    timers.delete(`ping:${item.id}`);
    void pingTelegram(item, token);
  }, delay);
  timers.set(`ping:${item.id}`, handle);
}

function showNowLater(item, token) {
  const delay = item.at - Date.now();
  if (delay <= 0 || delay > 2147483647) return;
  const handle = setTimeout(() => {
    timers.delete(item.id);
    void showNow(item);
    void pingTelegram(item, token);
    void self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) client.postMessage({ type: 'arvis-open', id: item.id });
    });
  }, delay);
  timers.set(item.id, handle);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const origin = self.location.origin;
      const open = clients.find((client) => client.url.startsWith(origin));
      if (open) {
        await open.focus();
        open.postMessage({ type: 'arvis-open', id: event.notification.tag });
        return;
      }
      if (self.clients.openWindow) await self.clients.openWindow('/');
    }),
  );
});
