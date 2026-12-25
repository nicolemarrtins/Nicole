"use client";

import { useEffect, useState } from "react";
import { readQueue } from "@/lib/offlineQueue";

/** A quiet banner while offline, saying what happens to captures. Announced to screen readers. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [queued, setQueued] = useState(0);
  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      setQueued(readQueue().length);
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("storage", update);
    window.addEventListener("nicole-os:queue", update);
    const t = setInterval(update, 4000);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("nicole-os:queue", update);
      clearInterval(t);
    };
  }, []);
  if (!offline && queued === 0) return <div role="status" aria-live="polite" className="sr-only" />;
  return (
    <div role="status" aria-live="polite"
      className="animate-fade fixed inset-x-0 top-0 z-40 bg-choc px-4 text-center text-[0.8rem] font-semibold text-ivory"
      style={{ paddingTop: "max(var(--safe-top), 0.4rem)", paddingBottom: "0.4rem" }}>
      {offline
        ? `You're offline. New captures are kept on this phone${queued ? ` (${queued} waiting)` : ""} and sent when you're back.`
        : `Sending ${queued} capture${queued > 1 ? "s" : ""} saved while offline…`}
    </div>
  );
}

type Mode = "hidden" | "ios" | "prompt";
interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/**
 * How to install the app. iPhone Safari has no install API, so it gets the two steps;
 * browsers that support it get a button. Hidden once installed or dismissed.
 */
export function InstallHint({ always = false }: { always?: boolean }) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (standalone) { setInstalled(true); return; }
    if (!always && localStorage.getItem("nos-install-dismissed")) return;
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
    if (ios) setMode("ios");
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BeforeInstallPromptEvent); setMode("prompt"); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [always]);

  if (always && installed) return <p className="text-[0.85rem] text-cocoa">Installed — you&apos;re using the Home Screen app.</p>;
  if (mode === "hidden") return always ? <p className="text-[0.85rem] text-cocoa">On iPhone: open this site in Safari, tap Share, then “Add to Home Screen”.</p> : null;
  const dismiss = () => { localStorage.setItem("nos-install-dismissed", "1"); setMode("hidden"); };
  return (
    <div className={always ? "" : "animate-rise mt-6 rounded-2xl bg-lavender-wash/70 px-4 py-3.5"}>
      {mode === "ios" ? (
        <p className="text-[0.9rem] leading-relaxed text-choc">
          <span className="font-semibold">Keep Nicole OS on your Home Screen.</span> In Safari, tap <span aria-label="the Share button">Share <ShareGlyph /></span>, then <span className="font-semibold">Add to Home Screen</span>. It opens full screen and can send reminders.
        </p>
      ) : (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-[0.9rem] text-choc"><span className="font-semibold">Install Nicole OS</span> for a full-screen app and reminders.</p>
          <button className="btn btn-primary min-h-10 px-4 text-sm" onClick={async () => { await evt?.prompt(); setMode("hidden"); }}>Install</button>
        </div>
      )}
      {!always && <button onClick={dismiss} className="mt-1 min-h-9 text-[0.8rem] font-semibold text-cocoa underline underline-offset-4">Not now</button>}
    </div>
  );
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-px" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3v12M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
