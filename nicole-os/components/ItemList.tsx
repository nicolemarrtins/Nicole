"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { relativeLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { KIND_LABEL, type Area, type Item, type Project } from "@/lib/types";
import { CheckIcon } from "./Icons";
import { ItemSheet } from "./ItemSheet";
import { useToast } from "./Toast";

export interface ListContext {
  today: string;
  areas: Area[];
  projects: Pick<Project, "id" | "name">[];
}

/** A list of items with complete-circle and tap-to-edit. */
export function ItemList({
  items, ctx, empty, showArea = true, dense = false,
}: {
  items: Item[];
  ctx: ListContext;
  empty?: string;
  showArea?: boolean;
  dense?: boolean;
}) {
  const [editing, setEditing] = useState<Item | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const router = useRouter();
  const toast = useToast();

  async function setStatus(item: Item, status: Item["status"]): Promise<{ next: Item | null }> {
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error("save failed");
    return res.json();
  }

  async function complete(item: Item) {
    setDone((s) => new Set(s).add(item.id));
    try {
      const { next } = await setStatus(item, "completed");
      toast(next?.due_date ? `Done · next one ${relativeLabel(next.due_date, ctx.today)}` : "Done", {
        label: "Undo",
        run: async () => {
          await setStatus(item, item.status);
          setDone((s) => { const n = new Set(s); n.delete(item.id); return n; });
          router.refresh();
        },
      });
      setTimeout(() => router.refresh(), 600);
    } catch {
      setDone((s) => { const n = new Set(s); n.delete(item.id); return n; });
      toast("Couldn't mark it done — check your connection");
    }
  }

  if (!items.length) {
    return empty ? <p className="py-3 text-[0.95rem] text-cocoa italic font-serif">{empty}</p> : null;
  }

  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((it) => {
          const isDone = done.has(it.id) || it.status === "completed";
          return (
            <li key={it.id} className={`flex items-start gap-3 ${dense ? "py-2.5" : "py-3.5"} transition-opacity ${done.has(it.id) ? "opacity-40" : ""}`}>
              {/* 44px tap target around a 26px circle. */}
              <button
                onClick={() => !isDone && complete(it)}
                aria-label={isDone ? `“${it.title}” completed` : `Mark “${it.title}” done`}
                aria-pressed={isDone}
                className="group -mx-[9px] -mb-[9px] -mt-[7px] flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              >
                <span className={`flex h-[26px] w-[26px] items-center justify-center rounded-full border-[1.5px] transition-colors ${
                  isDone ? "animate-pop border-sage-deep bg-sage-deep text-white" : it.priority === "high" || it.priority === "critical" ? "border-rose" : "border-beige group-hover:border-cocoa"
                }`}>
                  {isDone && <CheckIcon className="h-3.5 w-3.5" />}
                </span>
              </button>
              <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(it)}>
                <span className={`block text-[1rem] leading-snug ${isDone ? "text-cocoa line-through" : "text-choc"}`}>{it.title}</span>
                <Meta item={it} ctx={ctx} showArea={showArea} />
              </button>
            </li>
          );
        })}
      </ul>
      {editing && <ItemSheet item={editing} ctx={ctx} onClose={() => setEditing(null)} />}
    </>
  );
}

function Meta({ item, ctx, showArea }: { item: Item; ctx: ListContext; showArea: boolean }) {
  const area = ctx.areas.find((a) => a.id === item.area_id);
  const project = ctx.projects.find((p) => p.id === item.project_id);
  const date = item.kind === "waiting" ? item.follow_up_on ?? item.due_date : item.due_date;
  const late = date && date < ctx.today && item.status !== "completed";
  const parts: React.ReactNode[] = [];
  if (item.kind !== "task") parts.push(<span key="k">{KIND_LABEL[item.kind]}</span>);
  if (item.amount != null)
    parts.push(<span key="m" className="font-semibold text-sage-deep">{formatMoney(item.amount, item.currency)}</span>);
  if (item.recurrence) parts.push(<span key="r" title={`Repeats ${item.recurrence}`}>↻ {item.recurrence}</span>);
  if (date)
    parts.push(
      <span key="d" className={late ? "font-semibold text-rose-deep" : date === ctx.today ? "font-semibold text-choc" : ""}>
        {item.kind === "waiting" ? "Follow up " : ""}
        {relativeLabel(date, ctx.today)}
        {item.due_time ? ` · ${item.due_time}` : ""}
      </span>,
    );
  if (item.waiting_on && !item.title.includes(item.waiting_on)) parts.push(<span key="w">from {item.waiting_on}</span>);
  if (item.promised_to) parts.push(<span key="p">to {item.promised_to}</span>);
  if (project) parts.push(<span key="pr">{project.name}</span>);
  if (showArea && area) parts.push(<span key="a">{area.emoji} {area.name}</span>);
  if (!parts.length) return null;
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.8rem] text-cocoa">
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-beige">·</span>}
          {p}
        </span>
      ))}
    </span>
  );
}
