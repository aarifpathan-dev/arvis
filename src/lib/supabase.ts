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
          fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
        },
      })
    : null;

export const cloudEnabled = supabase !== null;
