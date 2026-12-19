"use client";

import Link from "next/link";
import { useCapture } from "./CaptureProvider";
import { MicIcon, SparkIcon } from "./Icons";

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
  return (
    <section className="mt-10 rounded-2xl bg-cream/80 p-5">
      <div className="flex items-center gap-2">
        <SparkIcon className="h-5 w-5 text-gold" />
        <h2 className="label">Ask Nicole OS</h2>
      </div>
      <p className="mt-2 font-serif text-lg leading-snug text-choc">
        “What am I forgetting?” · “What do I need to pay this week?”
      </p>
      <p className="mt-1 text-sm text-cocoa">The assistant and daily briefing arrive in the next phase.</p>
      <Link href="/ai" className="mt-3 inline-block text-sm font-semibold text-choc underline decoration-gold underline-offset-4">
        Open the Inbox
      </Link>
    </section>
  );
}
