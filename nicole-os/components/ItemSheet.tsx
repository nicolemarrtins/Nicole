"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { addDays } from "@/lib/dates";
import { CURRENCIES } from "@/lib/format";
import { ITEM_KINDS, ITEM_STATUSES, KIND_LABEL, PRIORITIES, RECURRENCES, RECURRENCE_LABEL, STATUS_LABEL, type Item } from "@/lib/types";
import { CloseIcon } from "./Icons";
import type { ListContext } from "./ItemList";
import { useToast } from "./Toast";
import { useDialog } from "./useDialog";

const SOURCE_LABEL: Record<string, string> = {
  manual: "Quick capture", voice: "Voice capture", gmail: "Gmail", calendar: "Calendar", bank: "Bank",
  claude_sync: "Claude Sync", document: "Document", ai_inferred: "Inferred by AI",
};

/** Edit any item. Every field is optional except the title. */
export function ItemSheet({ item, ctx, onClose }: { item: Item; ctx: ListContext; onClose: () => void }) {
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);
  const [f, setF] = useState(item);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  async function save() {
    setSaving(true);
    const patch = {
      kind: f.kind, title: f.title.trim() || item.title, notes: f.notes || null, area_id: f.area_id, project_id: f.project_id,
      due_date: f.due_date || null, due_time: f.due_time || null, priority: f.priority, status: f.status,
      waiting_on: f.waiting_on || null, follow_up_on: f.follow_up_on || null, promised_to: f.promised_to || null,
      recurrence: f.recurrence || null,
      amount: f.amount === null || Number.isNaN(f.amount) ? null : f.amount,
      currency: f.amount === null ? null : f.currency || "EUR",
    };
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      toast(d.error || "Couldn't save");
      return;
    }
    onClose();
    router.refresh();
  }

  /** Waiting items: "I chased them" → remind again in 3 days. */
  async function nudged() {
    const next = addDays(ctx.today, 3);
    const notes = [item.notes, `Followed up ${ctx.today}`].filter(Boolean).join("\n");
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ follow_up_on: next, notes }),
    });
    if (!res.ok) return toast("Couldn't save");
    onClose();
    toast("Noted — I'll remind you again in 3 days");
    router.refresh();
  }

  async function remove() {
    if (!confirm(`Delete “${item.title}”? This can't be undone.`)) return;
    const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    if (!res.ok) return toast("Couldn't delete");
    onClose();
    toast("Deleted");
    router.refresh();
  }

  // Portal to <body>: an animated ancestor's transform would otherwise trap a fixed-position sheet.
  return createPortal(
    <div ref={dialogRef} className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Edit ${KIND_LABEL[f.kind].toLowerCase()}`}>
      <div className="animate-fade absolute inset-0 bg-choc/30" onClick={onClose} />
      <div className="animate-sheet relative flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-[22px] bg-ivory" style={{ paddingBottom: "max(var(--safe-bottom), 12px)" }}>
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-beige" />
        <header className="flex items-center justify-between px-5 pt-3">
          <span className="label">{KIND_LABEL[f.kind]}</span>
          <button onClick={onClose} className="rounded-full p-2 text-cocoa hover:bg-cream" aria-label="Close"><CloseIcon className="h-5 w-5" /></button>
        </header>
        <div className="space-y-3 overflow-y-auto px-5 pb-4">
          <textarea
            aria-label="Title" value={f.title} rows={1} onChange={(e) => set("title", e.target.value)}
            className="w-full resize-none bg-transparent font-serif text-2xl leading-snug outline-none [field-sizing:content]"
          />
          <div className="grid grid-cols-2 gap-2">
            <Field label="Due">
              <input type="date" className="field" value={f.due_date ?? ""} onChange={(e) => set("due_date", e.target.value || null)} />
            </Field>
            <Field label="Time">
              <input type="time" className="field" value={f.due_time ?? ""} onChange={(e) => set("due_time", e.target.value || null)} />
            </Field>
            <Field label="Area">
              <select className="field" value={f.area_id ?? ""} onChange={(e) => set("area_id", e.target.value || null)}>
                <option value="">None</option>
                {ctx.areas.map((a) => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}
              </select>
            </Field>
            <Field label="Project">
              <select className="field" value={f.project_id ?? ""} onChange={(e) => set("project_id", e.target.value || null)}>
                <option value="">None</option>
                {ctx.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Type">
              <select className="field" value={f.kind} onChange={(e) => set("kind", e.target.value as Item["kind"])}>
                {ITEM_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select className="field" value={f.status} onChange={(e) => set("status", e.target.value as Item["status"])}>
                {ITEM_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </Field>
            <Field label="Priority">
              <select className="field" value={f.priority} onChange={(e) => set("priority", e.target.value as Item["priority"])}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
              </select>
            </Field>
            {(f.kind === "waiting" || f.status === "waiting") && (
              <>
                <Field label="Waiting on">
                  <input className="field" value={f.waiting_on ?? ""} onChange={(e) => set("waiting_on", e.target.value)} />
                </Field>
                <Field label="Follow up">
                  <input type="date" className="field" value={f.follow_up_on ?? ""} onChange={(e) => set("follow_up_on", e.target.value || null)} />
                </Field>
              </>
            )}
            <Field label="Repeats">
              <select className="field" value={f.recurrence ?? ""} onChange={(e) => set("recurrence", (e.target.value || null) as Item["recurrence"])}>
                <option value="">Doesn&apos;t repeat</option>
                {RECURRENCES.map((r) => <option key={r} value={r}>{RECURRENCE_LABEL[r]}</option>)}
              </select>
            </Field>
            {(["payment", "renewal", "purchase"].includes(f.kind) || f.amount != null) && (
              <Field label="Amount">
                <div className="flex gap-1.5">
                  <input
                    type="number" inputMode="decimal" step="0.01" className="field" value={f.amount ?? ""}
                    onChange={(e) => set("amount", e.target.value === "" ? null : Number(e.target.value))}
                  />
                  <select className="field w-24 shrink-0" value={f.currency ?? "EUR"} onChange={(e) => set("currency", e.target.value)}>
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </Field>
            )}
            {f.kind === "commitment" && (
              <Field label="Promised to">
                <input className="field" value={f.promised_to ?? ""} onChange={(e) => set("promised_to", e.target.value)} />
              </Field>
            )}
          </div>
          <Field label="Notes">
            <textarea className="field min-h-20" value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
          </Field>
          {(item.kind === "waiting" || item.status === "waiting") && item.status !== "completed" && (
            <button type="button" className="btn btn-quiet w-full" onClick={nudged}>
              I followed up — remind me again in 3 days
            </button>
          )}
          <div className="rounded-lg bg-cream/60 p-3 text-xs text-cocoa">
            <span className="label">Source</span>
            <p className="mt-1">
              {SOURCE_LABEL[item.source_type] ?? item.source_type} · {item.created_at.slice(0, 10)}
              {item.confidence !== null && item.confidence < 1 ? ` · AI confidence ${Math.round(item.confidence * 100)}%` : ""}
            </p>
            {item.source_text && item.source_text !== item.title && <p className="mt-1 font-serif italic">“{item.source_text}”</p>}
          </div>
        </div>
        <footer className="flex items-center justify-between border-t hairline px-5 pt-3">
          <button className="btn btn-ghost text-rose-deep" onClick={remove}>Delete</button>
          <button className="btn btn-primary min-w-28" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-cocoa">{label}</span>
      {children}
    </label>
  );
}
