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
      <span className="flex-1 font-serif text-[1.15rem] italic text-cocoa">What&apos;s on your mind?</span>
      <MicIcon className="h-5 w-5 text-cocoa" />
    </button>
  );
}

export function AskCard() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <section className="mt-10 rounded-2xl bg-cream/80 p-5">
      <div className="flex items-center gap-2">
        <SparkIcon className="h-5 w-5 text-gold-deep" />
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

const STARTERS = [
  "Pay electricity bill 30 Dec €84",
  "Ask Italy for the test cases",
  "Remember that my mortgage fixed rate ends in May 2027",
  "Vet appointment for Luna next Tuesday at 10",
];

/** First run: nothing stored yet. Show what Nicole OS understands, one tap to try. */
export function StartHere() {
  const { open } = useCapture();
  return (
    <section className="animate-rise mt-9 rounded-2xl border hairline bg-white/60 p-5" aria-labelledby="start-here">
      <h2 id="start-here" className="label">Start here</h2>
      <p className="mt-2 font-serif text-[1.25rem] leading-snug text-choc">Write things down the way you&apos;d say them. Nicole OS sorts them.</p>
      <ul className="mt-4 space-y-2">
        {STARTERS.map((s) => (
          <li key={s}>
            <button onClick={() => open(s)} className="flex w-full items-center gap-2 rounded-xl bg-cream/70 px-3.5 py-3 text-left text-[0.95rem] text-choc transition-colors hover:bg-cream">
              <span className="flex-1">“{s}”</span>
              <ChevronIcon className="h-4 w-4 text-cocoa" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[0.85rem] leading-relaxed text-cocoa">
        Nothing is saved until you confirm it. Later you can{" "}
        <Link href="/settings" className="font-semibold text-choc underline decoration-line underline-offset-4">connect Gmail, Calendar or your bank</Link>, or{" "}
        <Link href="/sync" className="font-semibold text-choc underline decoration-line underline-offset-4">import work from Claude</Link>.
      </p>
    </section>
  );
}
