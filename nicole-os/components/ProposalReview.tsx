"use client";

import { KIND_LABEL, RECURRENCES, RECURRENCE_LABEL, type AreaSlug } from "@/lib/types";
import { CURRENCIES } from "@/lib/format";
import { PROPOSAL_TYPES, type Proposal, type ProposalType, type ProposedItem } from "@/lib/ai/schema";
import type { Meta } from "./useMeta";
import { CloseIcon } from "./Icons";

export interface DraftItem extends ProposedItem {
  skip: boolean;
  mergeMode: "merge" | "new";
  answers: Record<number, string>; // question index → answer
}

export const TYPE_LABEL: Record<ProposalType, string> = { ...KIND_LABEL, fact: "Remember" };

export function toDrafts(p: Proposal): DraftItem[] {
  return p.items.map((it) => ({ ...it, skip: false, mergeMode: it.duplicate ? "merge" : "new", answers: {} }));
}

/** Fold an answer to "Which insurance?" into the title: "Renew my insurance" → "Renew my apartment insurance". */
export function applyTitleAnswer(title: string, question: string, answer: string): string {
  const a = answer.trim();
  if (!a) return title;
  const noun = question.match(/which\s+([\w-]+)/i)?.[1];
  if (noun) {
    const re = new RegExp(`\\b${noun}\\b`, "i");
    if (re.test(title) && !title.toLowerCase().includes(`${a.toLowerCase()} ${noun.toLowerCase()}`)) {
      return title.replace(re, (m) => `${a.toLowerCase()} ${m}`);
    }
  }
  return `${title} — ${a}`;
}

const AREA_TINT: Record<AreaSlug, string> = {
  home: "bg-gold-wash text-gold-deep",
  money: "bg-sage-wash text-sage-deep",
  admin: "bg-cream text-cocoa",
  work: "bg-lavender-wash text-lavender-deep",
  pets: "bg-gold-wash text-cocoa",
  personal: "bg-rose-wash text-rose-deep",
  self: "bg-rose-wash text-rose-deep",
  projects: "bg-lavender-wash text-cocoa",
};
export const areaTint = (s: AreaSlug | null | undefined) => (s ? AREA_TINT[s] : "bg-cream text-cocoa");

export function ProposalReview({
  proposal,
  drafts,
  setDrafts,
  meta,
}: {
  proposal: Proposal;
  drafts: DraftItem[];
  setDrafts: (d: DraftItem[]) => void;
  meta: Meta | null;
}) {
  const update = (i: number, patch: Partial<DraftItem>) =>
    setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  return (
    <div className="space-y-4">
      {proposal.notice && (
        <p className="rounded-lg bg-gold-wash px-3 py-2 text-sm text-cocoa">{proposal.notice}</p>
      )}
      {drafts.length === 0 && (
        <p className="text-cocoa">Nothing actionable found. It's saved in your Inbox so it isn't lost.</p>
      )}
      {drafts.map((d, i) => {
        const questions = proposal.questions
          .map((q, qi) => ({ ...q, qi }))
          .filter((q) => q.item_index === i);
        const isFact = d.type === "fact";
        return (
          <article
            key={i}
            className={`animate-rise rounded-xl border hairline bg-white/70 p-4 transition-opacity ${d.skip ? "opacity-40" : ""}`}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="mb-2 flex items-center gap-2">
              <select
                aria-label="Type"
                value={d.type}
                onChange={(e) => update(i, { type: e.target.value as ProposalType })}
                className={`chip appearance-none border-0 pr-2 outline-none ${isFact ? "bg-lavender-wash text-lavender-deep" : "bg-rose-wash text-rose-deep"}`}
              >
                {PROPOSAL_TYPES.map((t) => (
                  <option key={t} value={t}>{TYPE_LABEL[t]}</option>
                ))}
              </select>
              {d.confidence < 0.6 && <span className="chip bg-gold-wash text-gold-deep">Check this</span>}
              <button
                type="button"
                onClick={() => update(i, { skip: !d.skip })}
                className="ml-auto -mr-1 rounded-full p-1.5 text-cocoa hover:bg-cream"
                aria-label={d.skip ? "Include this" : "Don't save this"}
              >
                {d.skip ? <span className="px-1 text-xs font-semibold">Undo</span> : <CloseIcon className="h-4 w-4" />}
              </button>
            </div>

            <textarea
              aria-label="Title"
              value={d.title}
              rows={1}
              onChange={(e) => update(i, { title: e.target.value })}
              className="w-full resize-none bg-transparent font-serif text-xl leading-snug text-choc outline-none [field-sizing:content]"
            />

            {questions.map((q) => (
              <label key={q.qi} className="mt-3 block rounded-lg bg-cream/70 p-3">
                <span className="mb-1.5 block text-sm font-medium text-choc">{q.question}</span>
                {q.field === "due_date" ? (
                  <input
                    type="date"
                    className="field"
                    value={d.due_date ?? ""}
                    onChange={(e) => update(i, { due_date: e.target.value || null, answers: { ...d.answers, [q.qi]: e.target.value } })}
                  />
                ) : (
                  <input
                    className="field"
                    placeholder="Type an answer, or leave it"
                    value={d.answers[q.qi] ?? ""}
                    onChange={(e) => update(i, { answers: { ...d.answers, [q.qi]: e.target.value } })}
                  />
                )}
              </label>
            ))}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <select
                aria-label="Area"
                className="field text-sm"
                value={d.area ?? ""}
                onChange={(e) => update(i, { area: (e.target.value || null) as AreaSlug | null })}
              >
                <option value="">No area</option>
                {meta?.areas.map((a) => (
                  <option key={a.slug} value={a.slug}>{a.emoji} {a.name}</option>
                ))}
              </select>
              <input
                aria-label={isFact ? "Relevant date" : "Due date"}
                type="date"
                className="field text-sm"
                value={d.due_date ?? ""}
                onChange={(e) => update(i, { due_date: e.target.value || null })}
              />
              {meta && meta.projects.length > 0 && (
                <select
                  aria-label="Project"
                  className="field text-sm"
                  value={d.project_id ?? ""}
                  onChange={(e) => update(i, { project_id: e.target.value || null })}
                >
                  <option value="">No project</option>
                  {meta.projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              )}
              {!isFact && (d.due_time || d.type === "appointment") && (
                <input
                  aria-label="Time"
                  type="time"
                  className="field text-sm"
                  value={d.due_time ?? ""}
                  onChange={(e) => update(i, { due_time: e.target.value || null })}
                />
              )}
              {(["payment", "renewal"].includes(d.type) || d.amount != null) && (
                <div className="flex gap-1.5">
                  <input
                    aria-label="Amount" type="number" inputMode="decimal" step="0.01" placeholder="Amount"
                    className="field text-sm" value={d.amount ?? ""}
                    onChange={(e) => update(i, { amount: e.target.value === "" ? null : Number(e.target.value), currency: d.currency ?? "EUR" })}
                  />
                  <select aria-label="Currency" className="field w-20 shrink-0 text-sm" value={d.currency ?? "EUR"} onChange={(e) => update(i, { currency: e.target.value })}>
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              )}
              {!isFact && (d.recurrence || ["payment", "renewal"].includes(d.type)) && (
                <select
                  aria-label="Repeats" className="field text-sm" value={d.recurrence ?? ""}
                  onChange={(e) => update(i, { recurrence: (e.target.value || null) as DraftItem["recurrence"] })}
                >
                  <option value="">Doesn&apos;t repeat</option>
                  {RECURRENCES.map((r) => <option key={r} value={r}>{RECURRENCE_LABEL[r]}</option>)}
                </select>
              )}
              {d.type === "waiting" && (
                <input
                  aria-label="Waiting on"
                  className="field col-span-2 text-sm"
                  placeholder="Waiting on (person or company)"
                  value={d.waiting_on ?? ""}
                  onChange={(e) => update(i, { waiting_on: e.target.value || null })}
                />
              )}
              {d.type === "commitment" && (
                <input
                  aria-label="Promised to"
                  className="field col-span-2 text-sm"
                  placeholder="Promised to"
                  value={d.promised_to ?? ""}
                  onChange={(e) => update(i, { promised_to: e.target.value || null })}
                />
              )}
            </div>

            {d.duplicate && !isFact && (
              <div className="mt-3 rounded-lg border border-gold/40 bg-gold-wash/60 p-3 text-sm">
                <p className="text-choc">
                  Looks like <strong className="font-semibold">“{d.duplicate.title}”</strong>, which you already have.
                </p>
                <div className="mt-2 flex gap-2">
                  {(["merge", "new"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => update(i, { mergeMode: m })}
                      className={`chip border px-3 py-1 ${d.mergeMode === m ? "border-choc bg-choc text-ivory" : "border-line bg-white text-cocoa"}`}
                    >
                      {m === "merge" ? "Update that one" : "It's different — add"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
