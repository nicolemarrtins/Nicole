import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client: bypasses RLS. Server-only, and used for exactly two things:
 * reading/writing encrypted integration tokens (a table the browser can't reach),
 * and the scheduled sync, which runs without anyone signed in. Every query made with it
 * filters by user_id explicitly (see SupabaseStore).
 */
export function supabaseAdminConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

let client: SupabaseClient | null = null;
export function supabaseAdmin(): SupabaseClient {
  if (!supabaseAdminConfigured()) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
