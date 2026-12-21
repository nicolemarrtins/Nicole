import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { hourIn, isValidTimeZone, todayIn } from "@/lib/dates";
import { syncProvider } from "@/lib/integrations/sync";
import { pushConfigured, sendReminders } from "@/lib/push";
import { composeReminders } from "@/lib/reminders";
import { loadSnapshot } from "@/lib/snapshot";
import { storeMode, type Store } from "@/lib/store";
import { LocalStore } from "@/lib/store/local";
import { SupabaseStore } from "@/lib/store/supabase";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabaseAdmin";

export const maxDuration = 60;

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

async function users(): Promise<{ store: Store; tz: string }[]> {
  const fallbackTz = isValidTimeZone(process.env.NICOLE_TIMEZONE) ? process.env.NICOLE_TIMEZONE : "UTC";
  if (storeMode() === "local") {
    const store = new LocalStore();
    const tz = (await store.listPushSubscriptions()).map((s) => s.timezone).find(isValidTimeZone) ?? fallbackTz;
    return [{ store, tz }];
  }
  if (!supabaseAdminConfigured()) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for scheduled sync");
  const admin = supabaseAdmin();
  const [a, b] = await Promise.all([
    admin.from("integrations").select("user_id").neq("status", "not_connected"),
    admin.from("push_subscriptions").select("user_id,timezone,created_at").order("created_at", { ascending: false }),
  ]);
  if (a.error || b.error) throw new Error(a.error?.message ?? b.error?.message);
  const tzByUser = new Map<string, string>();
  for (const s of b.data ?? []) if (!tzByUser.has(s.user_id) && isValidTimeZone(s.timezone)) tzByUser.set(s.user_id, s.timezone);
  const ids = new Set([...(a.data ?? []).map((r) => r.user_id as string), ...(b.data ?? []).map((r) => r.user_id as string)]);
  // The service-role client bypasses RLS; SupabaseStore filters every query by this user_id.
  return [...ids].map((id) => ({ store: new SupabaseStore(admin, id, null), tz: tzByUser.get(id) ?? fallbackTz }));
}

/**
 * Scheduled: sync connected accounts, then send any reminders that are due.
 * Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`.
 * Returns counts only — no personal data.
 */
export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const summary = { users: 0, synced: 0, syncFailed: 0, pushed: 0, errors: 0 };
  for (const { store, tz } of await users()) {
    summary.users++;
    try {
      const when = { today: todayIn(tz), tz };
      for (const integ of await store.listIntegrations()) {
        if (integ.status === "not_connected") continue;
        const r = await syncProvider(store, integ.provider, when);
        if (r.ok) summary.synced++;
        else summary.syncFailed++;
      }
      if (pushConfigured()) {
        const snap = await loadSnapshot(store, when.today, tz);
        summary.pushed += (await sendReminders(store, composeReminders(snap, hourIn(tz)))).sent;
      }
    } catch (e) {
      console.error("Scheduled run failed for a user", e);
      summary.errors++;
    }
  }
  return NextResponse.json(summary);
}
