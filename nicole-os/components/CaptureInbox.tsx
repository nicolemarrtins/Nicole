"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Proposal } from "@/lib/ai/schema";
import { readQueue, type QueuedCapture } from "@/lib/offlineQueue";
import type { Capture } from "@/lib/types";
import { useCapture } from "./CaptureProvider";
import { useToast } from "./Toast";

/** Captures saved but not yet confirmed: review, retry or discard. Never silently dropped. */
export function CaptureInbox({ captures }: { captures: Capture[] }) {
  const { review } = useCapture();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [queued, setQueued] = useState<QueuedCapture[]>([]);

  useEffect(() => {
    const read = () => setQueued(readQueue());
    read();
    window.addEventListener("nicole-os:queue", read);
    return () => window.removeEventListener("nicole-os:queue", read);
  }, []);

  async function retry(c: Capture) {
    setBusy(c.id);
    const res = await fetch(`/api/capture/${c.id}/retry`, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok && d.proposal) review(c.id, d.proposal);
    else toast("Still couldn't structure it — try again later");
    router.refresh();
  }

  async function discard(c: Capture) {
    await fetch(`/api/capture/${c.id}/discard`, { method: "POST" });
    router.refresh();
  }

  if (!captures.length && !queued.length)
    return <p className="py-3 font-serif italic text-cocoa">All caught up. Nothing waiting for review.</p>;

  return (
    <ul className="divide-y divide-line">
      {queued.map((q) => (
        <li key={q.client_id} className="py-3">
          <p className="font-serif text-[1.05rem] text-choc">“{q.text}”</p>
          <p className="mt-1 text-xs text-gold-deep">On this phone only — will send when online</p>
        </li>
      ))}
      {captures.map((c) => {
        const proposal = c.extraction as Proposal | null;
        return (
          <li key={c.id} className="py-3.5">
            {c.source_type === "gmail" ? (
              <>
                <p className="flex items-center gap-1.5 text-xs text-cocoa">
                  <span className="chip bg-lavender-wash text-lavender-deep">From Gmail</span>
                  {c.source_ref?.startsWith("gmail:mock-") && <span className="chip bg-gold-wash text-gold-deep">Sample</span>}
                </p>
                <p className="mt-1.5 text-[1rem] leading-snug text-choc">{c.raw_text.split("\n")[0]}</p>
                <p className="mt-0.5 line-clamp-2 text-[0.85rem] text-cocoa">{c.raw_text.split("\n").slice(1).join(" ").trim()}</p>
              </>
            ) : (
              <p className="font-serif text-[1.05rem] leading-snug text-choc">“{c.raw_text}”</p>
            )}
            <p className="mt-0.5 text-xs text-cocoa">
              {c.status === "failed" ? `Couldn't structure: ${c.error ?? "unknown error"}` : proposal ? `${proposal.items.length} suggestion${proposal.items.length === 1 ? "" : "s"} ready` : "Not processed yet"}
            </p>
            <div className="mt-2 flex gap-2">
              {proposal && c.status === "proposed" ? (
                <button className="btn btn-quiet min-h-9 px-4 text-sm" onClick={() => review(c.id, proposal)}>Review</button>
              ) : (
                <button className="btn btn-quiet min-h-9 px-4 text-sm" onClick={() => retry(c)} disabled={busy === c.id}>
                  {busy === c.id ? "Working…" : "Try again"}
                </button>
              )}
              <button className="btn btn-ghost min-h-9 px-3 text-sm" onClick={() => discard(c)}>{c.source_type === "gmail" ? "Ignore" : "Discard"}</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
