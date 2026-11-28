const KEY = 'arvis.callsign';

export function callsign(): string {
  try {
    const stored = localStorage.getItem(KEY)?.trim();
    return stored && stored.length > 0 ? stored.slice(0, 24) : 'Sir';
  } catch {
    return 'Sir';
  }
}

export function saveCallsign(name: string): void {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  try {
    if (!clean || /^sir$/i.test(clean)) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, clean);
  } catch {
    // The spoken name still applies for this session.
  }
}
