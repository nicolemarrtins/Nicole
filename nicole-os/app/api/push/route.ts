import { NextResponse } from "next/server";
import { z } from "zod";
import { BadRequest, jsonBody, route } from "@/lib/api";
import { isValidTimeZone } from "@/lib/dates";
import { pushConfigured } from "@/lib/push";
import { getStore } from "@/lib/store";

const Sub = z.object({
  subscription: z.object({
    endpoint: z.string().url().startsWith("https://"),
    keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
  }),
  timezone: z.string().max(64).optional(),
});

/** Save this device's push subscription. */
export const POST = route(async (req: Request) => {
  if (!pushConfigured()) throw new BadRequest("Notifications aren't configured on the server (VAPID keys missing).");
  const { subscription, timezone } = Sub.parse(await jsonBody(req));
  await (await getStore()).savePushSubscription({
    endpoint: subscription.endpoint, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth,
    timezone: isValidTimeZone(timezone) ? timezone : null,
  });
  return NextResponse.json({ ok: true });
});

/** Stop notifications on this device. */
export const DELETE = route(async (req: Request) => {
  const { endpoint } = z.object({ endpoint: z.string().url() }).parse(await jsonBody(req));
  await (await getStore()).deletePushSubscription(endpoint);
  return NextResponse.json({ ok: true });
});
