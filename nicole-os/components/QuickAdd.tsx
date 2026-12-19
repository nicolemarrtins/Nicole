"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Project } from "@/lib/types";
import { PlusIcon } from "./Icons";
import { useToast } from "./Toast";

/** Add a plain task directly inside an area/project, no AI involved. */
export function QuickAdd({ areaId, projectId }: { areaId: string | null; projectId?: string }) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const res = await fetch("/api/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: title.trim(), area_id: areaId, project_id: projectId ?? null }),
    });
    setBusy(false);
    if (!res.ok) return toast("Couldn't add it");
    setTitle("");
    router.refresh();
  }
  return (
    <form onSubmit={add} className="flex items-center gap-3 border-t hairline py-2.5">
      <PlusIcon className="h-5 w-5 shrink-0 text-cocoa/60" />
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task"
        aria-label="Add a task"
        className="flex-1 bg-transparent py-1 text-[16px] outline-none placeholder:text-cocoa/50"
        disabled={busy}
      />
      {title.trim() && <button className="text-sm font-semibold text-choc" disabled={busy}>Add</button>}
    </form>
  );
}

export function NewProject({ areaId }: { areaId: string }) {
  const [name, setName] = useState("");
  const router = useRouter();
  const toast = useToast();
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim(), area_id: areaId }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast(d.error || "Couldn't create the project");
    setName("");
    if (d.existing) toast("That project already exists");
    router.push(`/projects/${d.project.id}`);
  }
  return (
    <form onSubmit={add} className="flex items-center gap-3 border-t hairline py-2.5">
      <PlusIcon className="h-5 w-5 shrink-0 text-cocoa/60" />
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="New project"
        aria-label="New project"
        className="flex-1 bg-transparent py-1 text-[16px] outline-none placeholder:text-cocoa/50"
      />
      {name.trim() && <button className="text-sm font-semibold text-choc">Create</button>}
    </form>
  );
}

export function ProjectStatus({ id, status }: { id: string; status: Project["status"] }) {
  const router = useRouter();
  async function change(s: string) {
    await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: s }),
    });
    router.refresh();
  }
  return (
    <select
      aria-label="Project status"
      value={status}
      onChange={(e) => change(e.target.value)}
      className="chip appearance-none border-0 bg-lavender-wash text-cocoa outline-none"
    >
      {["active", "paused", "done", "archived"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
    </select>
  );
}
