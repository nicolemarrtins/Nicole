"use client";

import Link from "next/link";
import { useState } from "react";
import type { Certainty, Finding } from "@/lib/intelligence";
import type { Item } from "@/lib/types";
import { useCapture } from "./CaptureProvider";
import { ItemSheet } from "./ItemSheet";
import type { ListContext } from "./ItemList";

const LABEL: Record<Certainty, { title: string; note: string; dot: string }> = {
  confirmed: { title: "Confirmed", note: "Stated in your records", dot: "bg-rose" },
  possible: { title: "Possible", note: "Patterns that often mean something slipped", dot: "bg-gold" },
  inferred: { title: "Inferred", note: "My reading, not a fact — check it", dot: "bg-lavender" },
};

export function FindingList({ findings, items, ctx, grouped = true }: {
  findings: Finding[];
  items: Item[];
  ctx: ListContext;
  grouped?: boolean;
}) {
  const [editing, setEditing] = useState<Item | null>(null);
  const { open } = useCapture();
  const groups = (["confirmed", "possible", "inferred"] as Certainty[])
    .map((c) => ({ c, list: findings.filter((f) => f.certainty === c) }))
    .filter((g) => g.list.length);

  const row = (f: Finding, n: number) => {
    const item = f.itemId ? items.find((i) => i.id === f.itemId) : undefined;
    const body = (
      <>
        <span className="block text-[1rem] leading-snug text-choc">{f.title}</span>
        <span className="mt-0.5 block text-[0.8rem] text-cocoa">{f.reason}</span>
      </>
    );
    return (
      <li key={n} className="flex items-start gap-3 py-3.5">
        <span className="mt-0.5 w-5 shrink-0 font-serif text-lg leading-none text-cocoa/60">{n}</span>
        <div className="min-w-0 flex-1">
          {item ? (
            <button className="w-full text-left" onClick={() => setEditing(item)}>{body}</button>
          ) : f.captureId ? (
            <Link href="/ai" className="block">{body}</Link>
          ) : f.projectId ? (
            <Link href={`/projects/${f.projectId}`} className="block">{body}</Link>
          ) : (
            <div>
              {body}
              {f.memoryId && (
                <button className="mt-2 text-sm font-semibold text-choc underline decoration-gold underline-offset-4" onClick={() => open(`Act on: ${f.title}`)}>
                  Plan something for it
                </button>
              )}
            </div>
          )}
        </div>
      </li>
    );
  };

  let n = 0;
  return (
    <>
      {grouped ? (
        groups.map(({ c, list }) => (
          <section key={c} className="mt-7">
            <div className="flex items-baseline gap-2 border-b hairline pb-2">
              <span className={`h-1.5 w-1.5 translate-y-[-2px] rounded-full ${LABEL[c].dot}`} />
              <h2 className="label">{LABEL[c].title}</h2>
              <span className="text-xs text-cocoa/70">{LABEL[c].note}</span>
            </div>
            <ul className="divide-y divide-line">{list.map((f) => row(f, ++n))}</ul>
          </section>
        ))
      ) : (
        <ul className="divide-y divide-line">{findings.map((f) => row(f, ++n))}</ul>
      )}
      {editing && <ItemSheet item={editing} ctx={ctx} onClose={() => setEditing(null)} />}
    </>
  );
}
