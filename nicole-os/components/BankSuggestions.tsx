"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatMoney } from "@/lib/format";
import { RECURRENCE_LABEL, type Recurrence } from "@/lib/types";
import { useToast } from "./Toast";

export interface PaidView { itemId: string; txId: string; title: string; amount: number; currency: string; reason: string; sample: boolean }
export interface RecurringView { key: string; merchant: string; name: string; amount: number; currency: string; recurrence: Recurrence; count: number; next: string; nextLabel: string; sample: boolean }

/** Bank suggestions. Each one waits for Nicole's answer; nothing is marked paid or added on its own. */
export function BankSuggestions({ paid, recurring }: { paid: PaidView[]; recurring: RecurringView[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function send(key: string, body: object, done: string) {
    setBusy(key);
    const res = await fetch("/api/bank", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    toast(res.ok ? (d.next ? `${done} · next one ${d.next.due_date}` : done) : d.error ?? "That didn't work");
    router.refresh();
  }

  return (
    <ul className="divide-y divide-line">
      {paid.map((p) => (
        <li key={p.txId} className="py-3.5">
          <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-sage-deep">Looks paid · possible</p>
          <p className="mt-1 text-[1.02rem] text-choc">{p.title} <span className="text-cocoa">{formatMoney(p.amount, p.currency)}</span></p>
          <p className="mt-0.5 text-[0.82rem] text-cocoa">{p.reason}{p.sample && <span className="chip ml-1.5 bg-gold-wash text-gold-deep">Sample</span>}</p>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-quiet min-h-9 px-4 text-sm" disabled={busy !== null}
              onClick={() => send(p.txId, { action: "paid", item_id: p.itemId, tx_id: p.txId }, "Marked as paid")}>Yes, mark paid</button>
            <button className="btn btn-ghost min-h-9 px-3 text-sm" disabled={busy !== null}
              onClick={() => send(p.txId, { action: "not_paid", tx_id: p.txId }, "Okay — not that one")}>Not this</button>
          </div>
        </li>
      ))}
      {recurring.map((r) => (
        <li key={r.key} className="py-3.5">
          <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-lavender-deep">Repeating charge · inferred</p>
          <p className="mt-1 text-[1.02rem] text-choc">{r.name} <span className="text-cocoa">{formatMoney(r.amount, r.currency)} {RECURRENCE_LABEL[r.recurrence].toLowerCase()}</span></p>
          <p className="mt-0.5 text-[0.82rem] text-cocoa">
            {r.count} similar payments to “{r.merchant}” and nothing tracks it. Next one likely {r.nextLabel}.
            {r.sample && <span className="chip ml-1.5 bg-gold-wash text-gold-deep">Sample</span>}
          </p>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-quiet min-h-9 px-4 text-sm" disabled={busy !== null}
              onClick={() => send(r.key, { action: "track", key: r.key }, `Tracking ${r.name}`)}>Track it</button>
            <button className="btn btn-ghost min-h-9 px-3 text-sm" disabled={busy !== null}
              onClick={() => send(r.key, { action: "ignore_recurring", key: r.key }, "Won't suggest it again")}>Ignore</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
