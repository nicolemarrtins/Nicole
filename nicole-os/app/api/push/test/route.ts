import { NextResponse } from "next/server";
import { BadRequest, route } from "@/lib/api";
import { pushConfigured, pushToAll } from "@/lib/push";
import { getStore } from "@/lib/store";

export const POST = route(async () => {
  if (!pushConfigured()) throw new BadRequest("Notifications aren't configured on the server (VAPID keys missing).");
  const r = await pushToAll(await getStore(), { title: "Nicole OS", body: "Notifications work. I'll only interrupt for things that matter.", url: "/", tag: "test" });
  if (!r.sent) {
    throw new BadRequest(
      r.removed ? "This device's subscription was no longer valid, so it was removed. Turn notifications on again."
      : r.failed ? "The push service refused the message. Try turning notifications off and on."
      : "No device is subscribed yet.",
    );
  }
  return NextResponse.json(r);
});
