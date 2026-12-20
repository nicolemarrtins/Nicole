"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCapture } from "./CaptureProvider";
import { ChevronIcon, MicIcon, SparkIcon } from "./Icons";

/** A large, inviting capture line on Home — the same sheet as the + button. */
export function CaptureLine() {
  const { open } = useCapture();
  return (
    <button
      onClick={() => open()}
      className="mt-6 flex w-full items-center gap-3 rounded-2xl border hairline bg-white/70 px-4 py-4 text-left shadow-[0_1px_0_rgba(63,43,34,0.03)] transition-colors hover:bg-white"
    >
      <span className="flex-1 font-serif text-[1.15rem] italic text-cocoa/70">What&apos;s on your mind?</span>
      <MicIcon className="h-5 w-5 text-cocoa/60" />
    </button>
  );
}

export function AskCard() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <section className="mt-10 rounded-2xl bg-cream/80 p-5">
      <div className="flex items-center gap-2">
        <SparkIcon className="h-5 w-5 text-gold" />
        <h2 className="label">Ask Nicole OS</h2>
      </div>
      <form
        className="mt-3 flex items-center gap-2 rounded-xl bg-white/80 py-1 pl-3 pr-1"
        onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/ai?q=${encodeURIComponent(q.trim())}`); }}
      >
        <input
          value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask Nicole OS"
          placeholder="What do I need to pay this week?"
          className="flex-1 bg-transparent py-2 text-[16px] outline-none placeholder:text-cocoa/50"
        />
        <button className="btn btn-primary min-h-9 px-4 text-sm" disabled={!q.trim()}>Ask</button>
      </form>
      <Link href="/forgetting" className="mt-3 flex items-center justify-between rounded-xl border border-gold/30 bg-gold-wash/60 px-4 py-3">
        <span className="font-serif text-[1.1rem] text-choc">What am I forgetting?</span>
        <ChevronIcon className="h-4 w-4 text-cocoa" />
      </Link>
    </section>
  );
}

/** Morning: briefing. Evening: check-in. Sunday/Monday: weekly reset. */
export function RitualCard({ hour, weekday }: { hour: number; weekday: number }) {
  const ritual =
    hour >= 17 ? { href: "/checkin", title: "Evening check-in", text: "Close the day: what moved, what didn't." }
    : (weekday === 0 || weekday === 1) && hour >= 8 ? { href: "/week", title: "Weekly reset", text: "See the week ahead in one place." }
    : hour < 12 ? { href: "/briefing", title: "Your morning briefing", text: "Everything that matters today, in one glance." }
    : null;
  if (!ritual) return null;
  return (
    <Link href={ritual.href} className="mt-4 flex items-center gap-3 rounded-2xl border hairline px-4 py-3.5">
      <span className="flex-1">
        <span className="block text-[0.95rem] font-semibold text-choc">{ritual.title}</span>
        <span className="text-[0.82rem] text-cocoa">{ritual.text}</span>
      </span>
      <ChevronIcon className="h-4 w-4 text-cocoa" />
    </Link>
  );
}
