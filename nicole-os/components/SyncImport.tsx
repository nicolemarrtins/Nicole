"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "./Toast";
import { formatMoney } from "@/lib/format";
import { relativeLabel } from "@/lib/dates";
import { RECURRENCE_LABEL } from "@/lib/types";
import type { PlanRow, SyncPlan } from "@/lib/sync/plan";

interface PreviewResponse {
  id: string;
  preview: { plan: SyncPlan; recognised: boolean; duplicateOf: { id: string; applied_at: string } | null };
  counts: { label: string; n: number }[];
}

const KIND_LABEL: Record<string, string> = {
  task: "Task", deadline: "Deadline", milestone: "Milestone", waiting: "Waiting for", commitment: "Commitment",
  risk: "Risk", decision: "Decision", fact: "Remember", status: "Status",
};
const ACTION_STYLE: Record<PlanRow["action"], string> = {
  create: "bg-sage-wash text-sage-deep", update: "bg-gold-wash text-gold-deep", complete: "bg-lavender-wash text-lavender-deep",
  unchanged: "bg-cream text-cocoa", skip: "bg-cream text-cocoa",
};
const ACTION_LABEL: Record<PlanRow["action"], string> = {
  create: "New", update: "Update", complete: "Mark done", unchanged: "Already here", skip: "Skipped",
};
const FIELD_LABEL: Record<string, string> = {
  due_date: "due", follow_up_on: "follow up", waiting_on: "waiting on", promised_to: "promised to",
  recurrence: "repeats", amount: "amount", project: "project",
};

const show = (v: string | null, today: string) =>
  v === null ? "none" : /^\d{4}-\d{2}-\d{2}$/.test(v) ? relativeLabel(v, today) : v;

export function SyncImport({ today }: { today: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<PreviewResponse | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function preview(t = text) {
    if (!t.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Couldn't read this sync");
      setData(d);
      setKeep(new Set((d as PreviewResponse).preview.plan.rows.filter((r) => r.include).map((r) => r.key)));
      setReviewing(false);
      sessionStorage.removeItem("nos-sync-draft");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read this sync");
    } finally {
      setBusy(false);
    }
  }

  // Arrived from quick capture with a pasted sync: preview it straight away.
  useEffect(() => {
    const draft = sessionStorage.getItem("nos-sync-draft");
    if (draft) {
      setText(draft);
      if (params.get("from") === "capture") void preview(draft);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function apply(keys: string[]) {
    if (!data) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sync/${data.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "apply", include: keys }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Couldn't add this sync");
      const r = d.result;
      const parts = [
        r.created && `${r.created} added`, r.updated && `${r.updated} updated`, r.completed && `${r.completed} marked done`,
        r.memories && `${r.memories} remembered`, r.projects && `${r.projects} new project${r.projects > 1 ? "s" : ""}`,
      ].filter(Boolean);
      toast(parts.length ? parts.join(" · ") : "Nothing new — everything was already in Nicole OS");
      setData(null);
      setText("");
      router.refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't add this sync — the paste is kept in your history");
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!data) return;
    setBusy(true);
    await fetch(`/api/sync/${data.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "discard" }) }).catch(() => undefined);
    setBusy(false);
    setData(null);
    toast("Discarded — nothing was added. The text is kept in your sync history.");
    router.refresh();
  }

  const rows = data?.preview.plan.rows ?? [];
  const actionable = useMemo(() => rows.filter((r) => r.include), [rows]);

  if (!data) {
    return (
      <div className="mt-5">
        <label htmlFor="sync-text" className="label">Paste a sync from Claude</label>
        <textarea
          id="sync-text"
          className="field mt-2 min-h-56 font-mono text-[0.85rem] leading-relaxed"
          placeholder={"PROJECT:\nAutomation EMEA\n\nNEW TASKS:\n* Contact regional stakeholders\n\nDEADLINES:\n* Stakeholder nominations — 28 Nov"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoCapitalize="off"
          spellCheck={false}
        />
        {error && <p role="alert" className="mt-2 text-sm text-rose-deep">{error}</p>}
        <button className="btn btn-primary mt-3 w-full" disabled={busy || !text.trim()} onClick={() => preview()}>
          {busy ? "Reading…" : "Preview import"}
        </button>
        <p className="mt-2 text-[0.78rem] leading-relaxed text-cocoa">Nothing is added until you confirm. The pasted text is kept in your sync history either way.</p>
      </div>
    );
  }

  const { plan, duplicateOf } = data.preview;
  return (
    <div className="mt-5 animate-rise" aria-live="polite">
      <div className="rounded-2xl border hairline bg-white/70 p-5">
        <p className="label">Import preview</p>
        {plan.projects.length > 0 && (
          <p className="mt-1.5 font-serif text-[1.35rem] leading-snug text-choc">
            {plan.projects.map((p, i) => (
              <span key={p.name}>
                {i > 0 && <span className="text-cocoa"> · </span>}
                {p.name}
                {!p.existingId && <span className="chip ml-1.5 align-middle bg-sage-wash text-sage-deep">New project</span>}
              </span>
            ))}
          </p>
        )}
        {duplicateOf && (
          <p className="mt-2 rounded-lg bg-gold-wash px-3 py-2 text-[0.82rem] text-choc">
            You imported this exact sync on {new Date(duplicateOf.applied_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}. Anything already added is shown as “Already here” and won&apos;t be duplicated.
          </p>
        )}
        <ul className="mt-3 space-y-1">
          {data.counts.map((c) => (
            <li key={c.label} className="flex items-baseline gap-2 text-[1.02rem] text-choc">
              <span className="w-7 text-right font-serif text-[1.25rem] tabular-nums">{c.n}</span>
              <span>{c.label}</span>
            </li>
          ))}
          {data.counts.length === 0 && <li className="text-cocoa">Nothing to import.</li>}
        </ul>
        {plan.unparsed.length > 0 && (
          <details className="mt-3 text-[0.82rem] text-cocoa">
            <summary className="cursor-pointer font-semibold text-rose-deep">
              {plan.unparsed.length} line{plan.unparsed.length > 1 ? "s" : ""} not understood — not imported
            </summary>
            <ul className="mt-1.5 space-y-1">
              {plan.unparsed.map((u) => <li key={u.line}><span className="tabular-nums">Line {u.line}:</span> “{u.text}” <span className="opacity-70">({u.reason})</span></li>)}
            </ul>
            <p className="mt-1.5">Add anything important through quick capture, or fix the heading and preview again.</p>
          </details>
        )}
        <div className="mt-4 flex flex-col gap-2">
          <button className="btn btn-primary" disabled={busy || actionable.length === 0} onClick={() => apply(actionable.map((r) => r.key))}>
            {busy ? "Adding…" : actionable.length ? `Add all (${actionable.length})` : "Nothing new to add"}
          </button>
          <div className="flex gap-2">
            <button className="btn btn-quiet flex-1" disabled={busy} onClick={() => setReviewing((v) => !v)} aria-expanded={reviewing}>
              {reviewing ? "Hide review" : "Review individually"}
            </button>
            <button className="btn btn-ghost flex-1" disabled={busy} onClick={discard}>Discard</button>
          </div>
        </div>
      </div>

      {reviewing && (
        <div className="mt-6">
          <ul className="divide-y divide-line">
            {rows.map((r) => <ReviewRow key={r.key} row={r} today={today} checked={keep.has(r.key)} disabled={busy}
              onToggle={(on) => setKeep((s) => { const n = new Set(s); if (on) n.add(r.key); else n.delete(r.key); return n; })} />)}
          </ul>
          <button className="btn btn-primary mt-4 w-full" disabled={busy || keep.size === 0} onClick={() => apply([...keep])}>
            {busy ? "Adding…" : `Add selected (${keep.size})`}
          </button>
        </div>
      )}
    </div>
  );
}

function ReviewRow({ row: r, today, checked, disabled, onToggle }: { row: PlanRow; today: string; checked: boolean; disabled: boolean; onToggle: (on: boolean) => void }) {
  // Rows that can't change anything ("already here", "repeated") have no checkbox.
  const toggleable = r.action !== "unchanged" && !(r.action === "skip" && !r.match);
  const f = r.fields;
  const facts = [
    f.due_date && `due ${relativeLabel(f.due_date, today)}`,
    f.follow_up_on && `follow up ${relativeLabel(f.follow_up_on, today)}`,
    f.waiting_on && r.kind === "waiting" && `from ${f.waiting_on}`,
    f.promised_to && `to ${f.promised_to}`,
    f.recurrence && RECURRENCE_LABEL[f.recurrence].toLowerCase(),
    f.amount != null && formatMoney(f.amount, f.currency),
    f.notes,
  ].filter(Boolean);
  return (
    <li className="py-3">
      <label className={`flex gap-3 ${toggleable ? "cursor-pointer" : ""}`}>
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-choc)]" checked={checked} disabled={disabled || !toggleable}
          onChange={(e) => onToggle(e.target.checked)} aria-label={`Include ${r.title}`} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-cocoa">{KIND_LABEL[r.kind] ?? r.kind}</span>
            <span className={`chip ${ACTION_STYLE[r.action]}`}>{r.section === "stale" ? "Not in this sync" : ACTION_LABEL[r.action]}</span>
          </span>
          <span className={`mt-0.5 block text-[1rem] ${r.action === "unchanged" || r.action === "skip" ? "text-cocoa" : "text-choc"}`}>{r.title}</span>
          {facts.length > 0 && <span className="mt-0.5 block text-[0.8rem] text-cocoa">{facts.join(" · ")}</span>}
          {r.changes.length > 0 && (
            <span className="mt-0.5 block text-[0.8rem] text-gold-deep">
              {r.changes.map((c) => `${FIELD_LABEL[c.field] ?? c.field}: ${show(c.from, today)} → ${show(c.to, today)}`).join(" · ")}
            </span>
          )}
          {r.action !== "create" && <span className="mt-0.5 block text-[0.78rem] text-cocoa">{r.reason}</span>}
        </span>
      </label>
    </li>
  );
}

export function CopyPrompt({ prompt }: { prompt: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast("Copied — paste it at the end of a Claude conversation");
    } catch {
      setOpen(true);
      toast("Couldn't copy automatically — select the text below");
    }
  }
  return (
    <div>
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" onClick={copy}>Copy the Sync prompt</button>
        <button className="btn btn-quiet" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? "Hide" : "Show"}</button>
      </div>
      {open && <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl border hairline bg-white/70 p-3 text-[0.78rem] leading-relaxed text-choc select-all">{prompt}</pre>}
    </div>
  );
}
