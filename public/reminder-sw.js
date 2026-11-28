const timers = new Map();

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'arvis-arm' || !Array.isArray(data.reminders)) return;
  for (const handle of timers.values()) clearTimeout(handle);
  timers.clear();
  const now = Date.now();
  const pending = data.reminders
    .filter((item) => item && typeof item.at === 'number' && typeof item.title === 'string' && typeof item.id === 'string')
    .filter((item) => item.at > now)
    .sort((left, right) => left.at - right.at);
  for (const item of pending) {
    const delay = item.at - now;
    if (delay > 2147483647) continue;
    const handle = setTimeout(() => {
      timers.delete(item.id);
      void self.registration.showNotification('A.R.V.I.S. // DIRECTIVE', {
        body: item.title,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: item.id,
        renotify: true,
        requireInteraction: true,
        silent: false,
        vibrate: [220, 80, 220, 80, 480],
      });
      void self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) client.postMessage({ type: 'arvis-open', id: item.id });
      });
    }, delay);
    timers.set(item.id, handle);
  }
  const soonest = pending[0];
  if (!soonest || typeof event.waitUntil !== 'function') return;
  const hold = Math.min(soonest.at - now, 4 * 60 * 1000);
  if (hold <= 0) return;
  event.waitUntil(new Promise((resolve) => setTimeout(resolve, hold)));
});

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
