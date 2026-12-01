export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

interface LoudNotification extends NotificationOptions {
  renotify?: boolean;
  vibrate?: number[];
}

export async function pushBrowserNotification(title: string, body: string, tag = 'arvis-reminder'): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const options: LoudNotification = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [220, 80, 220, 80, 480],
  };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      const existing = await registration.getNotifications({ tag });
      if (existing.length > 0) return;
      await registration.showNotification(title, options);
      return;
    }
  } catch {
    // Fall through to a page notification.
  }
  try {
    new Notification(title, options);
  } catch {
    // The in-app modal still carries the reminder.
  }
}

export interface ArmedReminder {
  id: string;
  title: string;
  at: number;
}

export async function syncAppBadge(count: number): Promise<void> {
  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0) await nav.setAppBadge?.(count);
    else await nav.clearAppBadge?.();
  } catch {
    // This browser has no home-screen badge.
  }
}

export async function settleReminderNotifications(openTags: string[]): Promise<void> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (!registration) return;
    const open = new Set(openTags);
    const notes = await registration.getNotifications();
    for (const note of notes) {
      if (!open.has(note.tag)) note.close();
    }
  } catch {
    // Closing a system notice is optional.
  }
}

export function armBackgroundReminders(reminders: ArmedReminder[], token: string | null = null): void {
  const worker = navigator.serviceWorker;
  if (!worker) return;
  void worker.getRegistration().then((registration) => {
    registration?.active?.postMessage({ type: 'arvis-arm', reminders, token });
  });
}
