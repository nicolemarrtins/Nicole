"use client";

import { useEffect, useRef } from "react";

/**
 * Modal sheet behaviour for keyboards and screen readers: Escape closes, Tab stays inside,
 * and focus goes back to whatever opened the sheet.
 */
// The element focused before a sheet opened. Needed because the opener (the + button) can
// disappear in the same render that opens the sheet, before this hook's effect runs.
let lastFocused: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("focusin", (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest?.('[role="dialog"]')) lastFocused = t;
  });
}

export function useDialog<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const active = document.activeElement as HTMLElement | null;
    const opener = active && active !== document.body ? active : lastFocused;
    const node = ref.current;
    if (node && !node.contains(document.activeElement)) {
      const first = node.querySelector<HTMLElement>("[autofocus], textarea, input, button");
      setTimeout(() => (document.activeElement === document.body || !node.contains(document.activeElement)) && first?.focus(), 90);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close.current(); return; }
      if (e.key !== "Tab" || !ref.current) return;
      const f = [...ref.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea, input:not([type="hidden"]), select, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      const [a, z] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener && document.contains(opener)) { opener.focus(); return; }
      // The opener was hidden while the sheet was open (the + button): find it again once it's back.
      const label = opener?.getAttribute("aria-label");
      if (label) setTimeout(() => document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]`)?.focus(), 60);
    };
  }, [open]);

  return ref;
}
