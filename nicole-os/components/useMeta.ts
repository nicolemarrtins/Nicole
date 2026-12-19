"use client";

import { useEffect, useState } from "react";
import type { Area } from "@/lib/types";

export interface Meta {
  areas: Area[];
  projects: { id: string; name: string; area_id: string | null }[];
}

let cache: Meta | null = null;

/** Areas + projects for pickers. Refetched each time a sheet opens so new projects appear. */
export function useMeta(active: boolean): Meta | null {
  const [meta, setMeta] = useState<Meta | null>(cache);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    fetch("/api/meta")
      .then((r) => (r.ok ? r.json() : null))
      .then((m: Meta | null) => {
        if (m && !cancelled) {
          cache = m;
          setMeta(m);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [active]);
  return meta;
}
