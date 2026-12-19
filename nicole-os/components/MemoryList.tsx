"use client";

import { useRouter } from "next/navigation";
import { relativeLabel } from "@/lib/dates";
import type { Memory } from "@/lib/types";
import { CloseIcon } from "./Icons";
import { useToast } from "./Toast";

/** Fact memory: things to know, not to do. */
export function MemoryList({ memories, today }: { memories: Memory[]; today: string }) {
  const router = useRouter();
  const toast = useToast();
  async function forget(m: Memory) {
    if (!confirm(`Forget “${m.content}”?`)) return;
    const res = await fetch(`/api/memories/${m.id}`, { method: "DELETE" });
    if (!res.ok) return toast("Couldn't remove it");
    router.refresh();
  }
  return (
    <ul className="divide-y divide-line">
      {memories.map((m) => (
        <li key={m.id} className="group flex items-start gap-3 py-3">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sage" />
          <span className="flex-1">
            <span className="block font-serif text-[1.05rem] leading-snug text-choc">{m.content}</span>
            {m.relevant_on && <span className="text-[0.8rem] text-cocoa">{relativeLabel(m.relevant_on, today)}</span>}
          </span>
          <button onClick={() => forget(m)} aria-label="Forget" className="rounded-full p-1.5 text-cocoa/50 hover:bg-cream hover:text-cocoa">
            <CloseIcon className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
