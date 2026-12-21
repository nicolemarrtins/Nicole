import "server-only";
import webpush from "web-push";
import type { Store } from "@/lib/store";
import type { Reminder } from "@/lib/reminders";

/**
 * Web Push (VAPID). On iPhone this works for the app added to the Home Screen, iOS 16.4+.
 * Generate keys once with: npx web-push generate-vapid-keys
 */
export function pushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let ready = false;
function init() {
  if (ready) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:nicole-os@example.invalid",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  ready = true;
}

export interface PushResult {
  sent: number;
  failed: number;
  removed: number;
}

/** Send to every device Nicole subscribed. Dead subscriptions (404/410) are removed. */
export async function pushToAll(store: Store, payload: { title: string; body: string; url: string; tag?: string }): Promise<PushResult> {
  init();
  const subs = await store.listPushSubscriptions();
  const r: PushResult = { sent: 0, failed: 0, removed: 0 };
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 6 * 3600, urgency: "normal" },
      );
      r.sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await store.deletePushSubscription(s.endpoint);
        r.removed++;
      } else {
        console.error("Push failed", code, e);
        r.failed++;
      }
    }
  }
  return r;
}

/** Claim each reminder (so it's never sent twice), then push it. */
export async function sendReminders(store: Store, reminders: Reminder[]): Promise<{ sent: number; skipped: number }> {
  let sent = 0, skipped = 0;
  if (!reminders.length || !(await store.listPushSubscriptions()).length) return { sent, skipped: reminders.length };
  for (const rem of reminders) {
    const { url, ...record } = rem;
    if (!(await store.claimNotification(record))) {
      skipped++;
      continue;
    }
    const r = await pushToAll(store, { title: rem.title, body: rem.body, url, tag: rem.dedupe_key });
    if (r.sent) sent++;
  }
  return { sent, skipped };
}
