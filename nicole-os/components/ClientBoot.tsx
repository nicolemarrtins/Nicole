"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { flushQueue } from "@/lib/offlineQueue";

/** Runs once per page load: timezone cookie, service worker, offline-queue sync. */
export function ClientBoot() {
  const router = useRouter();

  useEffect(() => {
    // 1. Timezone — "today" and "overdue" follow the device Nicole is holding.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const current = document.cookie.match(/(?:^|; )tz=([^;]*)/)?.[1];
    if (tz && decodeURIComponent(current ?? "") !== tz) {
      document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }

    // 2. Service worker (production only, so dev reloads stay fresh).
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    // 3. Send anything captured while offline.
    const sync = async () => {
      const n = await flushQueue();
      if (n > 0) router.refresh();
    };
    sync();
    window.addEventListener("online", sync);
    const onVisible = () => document.visibilityState === "visible" && sync();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return null;
}
