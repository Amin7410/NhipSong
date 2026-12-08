import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true' || !url || !anonKey;

export const supabase: SupabaseClient | null =
  !isDemoMode && url && anonKey
    ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } })
    : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY trong file .env');
  }
  return supabase;
}

/** Public URL of an Edge Function (used for links that open outside the app, e.g. the wallpaper). */
export function functionUrl(name: string): string {
  return `${(url ?? '').replace(/\/$/, '')}/functions/v1/${name}`;
}
