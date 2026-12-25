"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Integration, Provider } from "@/lib/integrations/types";
import { useToast } from "./Toast";

export interface ConnectionView {
  provider: Provider;
  name: string;
  what: string;          // what it does, in one line
  privacy: string;       // what it can and can't see
  integration: Integration | null;
  missing: string[];     // server settings still needed for a live connection
  connectHref: string;
  sampleAllowed: boolean;
}

function ago(iso: string | null): string {
  if (!iso) return "never";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString("en-IE", { day: "numeric", month: "short" });
}

/** "4 min ago", computed after hydration so server and browser never disagree about the minute. */
function Ago({ iso }: { iso: string | null }) {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    setLabel(ago(iso));
    const t = setInterval(() => setLabel(ago(iso)), 60_000);
    return () => clearInterval(t);
  }, [iso]);
  return <time dateTime={iso ?? undefined}>{label ?? (iso ? new Date(iso).toISOString().slice(0, 10) : "never")}</time>;
}

export function ConnectionCard({ c }: { c: ConnectionView }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const i = c.integration;
  const connected = i && i.status !== "not_connected";
  const mock = connected && i.mode === "mock";

  async function act(action: "sync" | "sample" | "disconnect") {
    if (action === "disconnect" && !confirm(`Disconnect ${c.name}? Synced data is removed from Nicole OS; items you accepted stay.`)) return;
    setBusy(action);
    const res = await fetch(`/api/integrations/${c.provider}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    toast(d.message ?? d.error ?? (res.ok ? "Done" : "That didn't work"));
    router.refresh();
  }

  const chip = !connected
    ? c.missing.length ? ["Not configured", "bg-cream text-cocoa"] : ["Not connected", "bg-cream text-cocoa"]
    : mock ? ["MOCK · sample data", "bg-gold-wash text-gold-deep"]
    : i.status === "needs_attention" ? ["Needs attention", "bg-rose-wash text-rose-deep"]
    : ["Connected", "bg-sage-wash text-sage-deep"];

  return (
    <li className="py-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-choc">{c.name}</span>
        <span className={`chip ${chip[1]}`}>{chip[0]}</span>
      </div>
      <p className="mt-1 text-[0.82rem] leading-relaxed text-cocoa">{c.what}</p>

      {connected && (
        <p className="mt-1.5 text-[0.82rem] text-cocoa">
          {mock ? "Sample data, not your account. " : i.account_label ? `${i.account_label} · ` : ""}
          Last synced <Ago iso={i.last_synced_at} />
        </p>
      )}
      {connected && i.last_error && (
        <p className="mt-1.5 rounded-xl bg-rose-wash px-3 py-2 text-[0.82rem] leading-relaxed text-rose-deep">{i.last_error}</p>
      )}
      {!connected && c.missing.length > 0 && (
        <p className="mt-1.5 text-[0.8rem] leading-relaxed text-cocoa">
          To connect a real account, the server needs: <code className="text-choc">{c.missing.join(", ")}</code>. See the README.
        </p>
      )}
      <p className="mt-1.5 text-[0.78rem] leading-relaxed text-cocoa">{c.privacy}</p>

      <div className="mt-2.5 flex flex-wrap gap-2">
        {connected ? (
          <>
            <button className="btn btn-quiet min-h-9 px-4 text-sm" disabled={busy !== null} onClick={() => act("sync")}>
              {busy === "sync" ? "Syncing…" : "Sync now"}
            </button>
            {i.status === "needs_attention" && !mock && <a className="btn btn-quiet min-h-9 px-4 text-sm" href={c.connectHref}>Reconnect</a>}
            <button className="btn btn-ghost min-h-9 px-3 text-sm" disabled={busy !== null} onClick={() => act("disconnect")}>
              {mock ? "Remove sample data" : "Disconnect"}
            </button>
          </>
        ) : (
          <>
            {c.missing.length === 0 && <a className="btn btn-primary min-h-9 px-4 text-sm" href={c.connectHref}>Connect</a>}
            {c.sampleAllowed && (
              <button className="btn btn-quiet min-h-9 px-4 text-sm" disabled={busy !== null} onClick={() => act("sample")}>
                {busy === "sample" ? "Loading…" : "Try with sample data"}
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** Shows the result of an OAuth round-trip (?connected= / ?error=), then cleans the URL. */
export function ConnectFlash({ ok, message }: { ok: boolean; message: string }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    window.history.replaceState(null, "", "/settings");
  }, []);
  if (!shown) return null;
  return (
    <div className={`mt-5 flex items-start gap-3 rounded-2xl px-4 py-3 text-[0.9rem] leading-relaxed ${ok ? "bg-sage-wash text-sage-deep" : "bg-rose-wash text-rose-deep"}`}>
      <p className="flex-1">{message}</p>
      <button className="text-xs font-semibold" onClick={() => setShown(false)}>Close</button>
    </div>
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type PushState = "checking" | "unsupported" | "needs-install" | "denied" | "off" | "on";

/** Web Push for this device. On iPhone it needs the Home Screen app (iOS 16.4+). */
export function NotificationsCard({ vapidKey }: { vapidKey: string | null }) {
  const toast = useToast();
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(ios && !standalone ? "needs-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function enable() {
    if (!vapidKey) return;
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setState("denied");
        return;
      }
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) });
      const res = await fetch("/api/push", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (!res.ok) {
        await sub.unsubscribe();
        throw new Error((await res.json().catch(() => ({}))).error ?? "Couldn't save the subscription");
      }
      setState("on");
      toast("Notifications on for this device");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't turn notifications on");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  async function test() {
    const res = await fetch("/api/push/test", { method: "POST" });
    const d = await res.json().catch(() => ({}));
    toast(res.ok ? "Test sent" : d.error ?? "Test failed");
  }

  const text: Record<PushState, string> = {
    checking: "Checking this device…",
    unsupported: "This browser can't receive notifications.",
    "needs-install": "On iPhone, notifications work once Nicole OS is on your Home Screen (Share → Add to Home Screen, iOS 16.4 or later). Open it from there, then come back here.",
    denied: "Notifications are blocked for Nicole OS. Allow them in your device settings, then come back here.",
    off: "Off on this device.",
    on: "On for this device. You'll get a morning summary when there's something worth saying, and a nudge only for things that genuinely need you. Nothing between 22:00 and 08:00.",
  };
  return (
    <li className="py-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-choc">Notifications</span>
        <span className={`chip ${!vapidKey ? "bg-cream text-cocoa" : state === "on" ? "bg-sage-wash text-sage-deep" : "bg-cream text-cocoa"}`}>
          {!vapidKey ? "Not configured" : state === "on" ? "On" : "Off"}
        </span>
      </div>
      <p className="mt-1 text-[0.82rem] leading-relaxed text-cocoa">
        {vapidKey ? text[state] : "The server needs NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (see the README). Until then, reminders appear inside the app only."}
      </p>
      {vapidKey && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {state === "off" && <button className="btn btn-primary min-h-9 px-4 text-sm" disabled={busy} onClick={enable}>Turn on</button>}
          {state === "on" && (
            <>
              <button className="btn btn-quiet min-h-9 px-4 text-sm" onClick={test}>Send a test</button>
              <button className="btn btn-ghost min-h-9 px-3 text-sm" disabled={busy} onClick={disable}>Turn off</button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
