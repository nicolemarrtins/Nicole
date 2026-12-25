"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, relativeLabel } from "@/lib/dates";
import type { Item } from "@/lib/types";
import { useCapture } from "./CaptureProvider";
import { CheckIcon } from "./Icons";
import type { ListContext } from "./ItemList";
import { useToast } from "./Toast";

type Outcome = { label: string; tone: string };

/** Walk through today's open items. Nothing is marked done unless Nicole taps it. */
export function CheckIn({ planned, done, ctx }: { planned: Item[]; done: Item[]; ctx: ListContext }) {
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [picking, setPicking] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();
  const { open } = useCapture();

  async function patch(item: Item, body: Record<string, unknown>, outcome: Outcome) {
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    if (!res.ok) return toast("Couldn't save that — try again");
    setOutcomes((o) => ({ ...o, [item.id]: outcome }));
    setPicking(null);
  }

  const handled = Object.keys(outcomes).length;

  return (
    <div className="mt-6">
      {planned.length > 0 && (
        <ul className="space-y-3">
          {planned.map((i) => {
            const o = outcomes[i.id];
            return (
              <li key={i.id} className="rounded-xl border hairline bg-white/70 p-4">
                <p className={`text-[1.02rem] ${o ? "text-cocoa" : "text-choc"}`}>{i.title}</p>
                <p className="text-[0.8rem] text-cocoa">
                  {i.due_date && i.due_date < ctx.today ? `Was due ${relativeLabel(i.due_date, ctx.today).toLowerCase()}` : "Planned for today"}
                </p>
                {o ? (
                  <p className={`mt-2 text-sm font-semibold ${o.tone}`}>{o.label}</p>
                ) : picking === i.id ? (
                  <div className="mt-3 flex items-center gap-2">
                    <input type="date" className="field" min={ctx.today} aria-label="New date"
                      onChange={(e) => e.target.value && patch(i, { due_date: e.target.value, status: "planned" }, { label: `Moved to ${relativeLabel(e.target.value, ctx.today)}`, tone: "text-gold-deep" })} />
                    <button className="btn btn-ghost" onClick={() => setPicking(null)}>Cancel</button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="btn btn-quiet min-h-9 px-3.5 text-sm" onClick={() => patch(i, { status: "completed" }, { label: "Done ✓", tone: "text-sage-deep" })}>
                      <CheckIcon className="h-4 w-4" /> Done
                    </button>
                    <button className="btn btn-quiet min-h-9 px-3.5 text-sm" onClick={() => patch(i, { due_date: addDays(ctx.today, 1) }, { label: "Moved to tomorrow", tone: "text-gold-deep" })}>
                      Tomorrow
                    </button>
                    <button className="btn btn-quiet min-h-9 px-3.5 text-sm" onClick={() => setPicking(i.id)}>Another day</button>
                    <button className="btn btn-quiet min-h-9 px-3.5 text-sm" onClick={() => patch(i, { status: "in_progress" }, { label: "Still in progress", tone: "text-lavender-deep" })}>
                      In progress
                    </button>
                    <button className="btn btn-ghost min-h-9 px-3 text-sm"
                      onClick={() => confirm(`Drop “${i.title}”? It will be marked cancelled.`) && patch(i, { status: "cancelled" }, { label: "Dropped", tone: "text-cocoa" })}>
                      Drop it
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {done.length > 0 && (
        <section className="mt-8">
          <h2 className="label border-b hairline pb-2">Finished today</h2>
          <ul className="divide-y divide-line">
            {done.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2.5 text-cocoa">
                <CheckIcon className="h-4 w-4 text-sage-deep" /> <span className="line-through">{i.title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8 rounded-2xl bg-cream/80 p-5">
        <h2 className="label">Anything else?</h2>
        <p className="mt-2 font-serif text-lg leading-snug text-choc">
          Did anything change today, or did you mention something that should be remembered?
        </p>
        <button className="btn btn-primary mt-4" onClick={() => open()}>Capture it</button>
      </section>

      {(handled > 0 || planned.length === 0) && (
        <button className="btn btn-ghost mt-6 w-full" onClick={() => router.push("/")}>
          {handled === planned.length ? "All set — good night" : "Finish for now"}
        </button>
      )}
    </div>
  );
}
