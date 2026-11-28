import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function configured(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.includes('your-') && !trimmed.includes('your_');
}

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function uplinkUrl(): string {
  return new URL('/api/supabase', window.location.origin).href;
}

function uplinkFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  try {
    const url = new URL(href, window.location.origin);
    if (url.pathname.startsWith('/api/supabase/')) {
      const path = `${url.pathname.slice('/api/supabase'.length)}${url.search}`;
      const proxied = new URL('/api/supabase', url.origin);
      proxied.searchParams.set('path', path);
      return fetch(proxied, init);
    }
  } catch {
    // Keep the original request when the address cannot be rewritten.
  }
  return fetch(input, init);
}

export const supabase: SupabaseClient | null =
  configured(url) && configured(anonKey)
    ? createClient(uplinkUrl(), anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'arvis.auth',
        },
        global: {
          fetch: uplinkFetch,
        },
      })
    : null;

export const cloudEnabled = supabase !== null;
