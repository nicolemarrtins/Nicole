"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

interface ToastMsg {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

const Ctx = createContext<(text: string, action?: ToastMsg["action"]) => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((text: string, action?: ToastMsg["action"]) => {
    if (timer.current) clearTimeout(timer.current);
    setMsg({ id: Date.now(), text, action });
    timer.current = setTimeout(() => setMsg(null), action ? 6000 : 3500);
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 z-[45] flex justify-center px-5"
        style={{ bottom: "calc(var(--nav-h) + var(--safe-bottom) + 84px)" }}
      >
        {msg && (
          <div
            key={msg.id}
            className="animate-rise pointer-events-auto flex items-center gap-4 rounded-full bg-choc px-5 py-3 text-sm text-ivory shadow-lg"
          >
            <span>{msg.text}</span>
            {msg.action && (
              <button
                className="font-semibold text-gold-deep"
                onClick={() => {
                  msg.action!.run();
                  setMsg(null);
                }}
              >
                {msg.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
