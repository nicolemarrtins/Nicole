"use client";

import { useEffect, useRef, useState } from "react";
import type { Answer, Turn } from "@/lib/ai/assistant";
import { SparkIcon } from "./Icons";

interface Message extends Turn {
  answer?: Answer;
  error?: boolean;
}

const SUGGESTIONS = [
  "What am I forgetting?",
  "What do I need to pay this week?",
  "What am I waiting for?",
  "What do I have tomorrow?",
  "Show me everything overdue",
  "What changed since yesterday?",
];

export function Assistant({ initialQuestion }: { initialQuestion?: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    const history: Turn[] = messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: question }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages((m) => [...m, { role: "assistant", content: data.answer, answer: data }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "I couldn't reach your data just now. Try again in a moment.", error: true }]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialQuestion && !asked.current) {
      asked.current = true;
      ask(initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  return (
    <section className="mt-6">
      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => ask(s)} className="chip border hairline bg-white/70 px-3 py-2 text-[0.82rem] font-medium text-choc">
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-5">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="animate-rise ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-choc px-4 py-2.5 text-[0.98rem] text-ivory">
              {m.content}
            </p>
          ) : (
            <div key={i} className="animate-rise">
              <div className="flex items-start gap-2.5">
                <SparkIcon className="mt-1 h-4 w-4 shrink-0 text-gold-deep" />
                <p className="whitespace-pre-line font-serif text-[1.08rem] leading-relaxed text-choc">{m.content}</p>
              </div>
              {m.answer?.notice && <p className="ml-6 mt-2 text-xs text-gold-deep">{m.answer.notice}</p>}
              {m.answer && m.answer.sources.length > 0 && (
                <details className="ml-6 mt-2 text-[0.78rem] text-cocoa">
                  <summary className="cursor-pointer select-none">
                    {m.answer.sources.length} source{m.answer.sources.length > 1 ? "s" : ""} · {[...new Set(m.answer.sources.map((s) => s.source))].join(", ")}
                  </summary>
                  <ul className="mt-1.5 space-y-1">
                    {m.answer.sources.map((s) => (
                      <li key={s.id}>
                        <span className="font-semibold">{s.source}</span> · {s.title}
                        {s.detail ? <span className="text-cocoa"> · {s.detail}</span> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ),
        )}
        {busy && <div className="shimmer ml-6 h-16 rounded-xl" aria-label="Thinking" />}
      </div>
      <div ref={endRef} />

      <form
        onSubmit={(e) => { e.preventDefault(); ask(input); }}
        className="mt-5 flex items-center gap-2 rounded-2xl border hairline bg-white/80 py-1.5 pl-4 pr-1.5"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Nicole OS…"
          aria-label="Ask Nicole OS"
          className="flex-1 bg-transparent py-2 text-[16px] outline-none placeholder:text-cocoa/50"
        />
        <button className="btn btn-primary min-h-10 px-4" disabled={busy || !input.trim()}>Ask</button>
      </form>
    </section>
  );
}
