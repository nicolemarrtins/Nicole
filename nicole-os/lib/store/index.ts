import "server-only";
import { cookies } from "next/headers";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase";
import { isValidTimeZone, todayIn, hourIn } from "@/lib/dates";
import { LocalStore } from "./local";
import { SupabaseStore } from "./supabase";
import { AuthRequiredError, type Store } from "./types";

export { AuthRequiredError, NotFoundError } from "./types";
export type { Store } from "./types";

export function storeMode(): "supabase" | "local" {
  if (supabaseConfigured()) return "supabase";
  if (process.env.NODE_ENV === "production" && process.env.NICOLE_ALLOW_LOCAL_STORE !== "1") {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY " +
        "(or NICOLE_ALLOW_LOCAL_STORE=1 to use the dev JSON store deliberately).",
    );
  }
  return "local";
}

/** Returns the store for the current signed-in user. Throws AuthRequiredError if signed out. */
export async function getStore(): Promise<Store> {
  if (storeMode() === "local") return new LocalStore();
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new AuthRequiredError();
  return new SupabaseStore(sb, data.user.id, data.user.email ?? null);
}

/** Nicole's timezone: the device's (cookie set by the client), then env, then UTC. */
export async function getTimeZone(): Promise<string> {
  const c = (await cookies()).get("tz")?.value;
  const decoded = c ? decodeURIComponent(c) : undefined;
  if (isValidTimeZone(decoded)) return decoded;
  if (isValidTimeZone(process.env.NICOLE_TIMEZONE)) return process.env.NICOLE_TIMEZONE;
  return "UTC";
}

export async function getToday(): Promise<{ today: string; hour: number; tz: string }> {
  const tz = await getTimeZone();
  return { today: todayIn(tz), hour: hourIn(tz), tz };
}
