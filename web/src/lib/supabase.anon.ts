import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client for server code, always as a guest. RLS decides what it can
 * read, so a private account or a draft never reaches a public page.
 *
 * One per request: nothing is shared between visitors.
 */
export function createAnonClient(): SupabaseClient {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

  if (!url || !key) {
    throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY");
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
