"use client";

import { looksLikeSync } from "@/lib/sync/detect";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Proposal } from "@/lib/ai/schema";
import { enqueue, newClientId } from "@/lib/offlineQueue";
import { CloseIcon, MicIcon, PlusIcon } from "./Icons";
import { ProposalReview, applyTitleAnswer, toDrafts, type DraftItem } from "./ProposalReview";
import { ToastProvider, useToast } from "./Toast";
import { useDialog } from "./useDialog";
import { useMeta } from "./useMeta";

type Phase =
  | { name: "closed" }
  | { name: "compose" }
  | { name: "thinking" }
  | { name: "review"; captureId: string; proposal: Proposal }
  | { name: "failed"; captureId: string; error: string };

interface CaptureApi {
  open: (prefill?: string) => void;
  review: (captureId: string, proposal: Proposal) => void;
}

const Ctx = createContext<CaptureApi>({ open: () => undefined, review: () => undefined });
export const useCapture = () => useContext(Ctx);

export function CaptureProvider({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <CaptureInner>{children}</CaptureInner>
    </ToastProvider>
  );
}

const EXAMPLES = [
  "Buy dog food Saturday",
  "Ask Italy for the test cases",
  "My apartment insurance expires 15 March",
  "Remember that my mortgage fixed rate ends in May 2027",
  "I promised Sarah I would send the photos",
];

function CaptureInner({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ name: "closed" });
  const [text, setText] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const toast = useToast();
  const meta = useMeta(phase.name !== "closed");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const placeholder = useRef(EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]);

  const open = useCallback((prefill?: string) => {
    setText(prefill ?? "");
    setUsedVoice(false);
    setPhase({ name: "compose" });
  }, []);

  const review = useCallback((captureId: string, proposal: Proposal) => {
    setDrafts(toDrafts(proposal));
    setPhase({ name: "review", captureId, proposal });
  }, []);

  const close = () => setPhase({ name: "closed" });
  // Escape closes; a capture being reviewed stays safe in the Inbox. Not while Claude is thinking.
  const dialogRef = useDialog<HTMLDivElement>(phase.name !== "closed", () => { if (phase.name !== "thinking") close(); });

  useEffect(() => {
    if (phase.name === "compose") setTimeout(() => inputRef.current?.focus(), 80);
  }, [phase.name]);

  // Lock background scroll while the sheet is open.
  useEffect(() => {
    document.body.style.overflow = phase.name === "closed" ? "" : "hidden";
  }, [phase.name]);

  async function submit() {
    const t = text.trim();
    if (!t) return;
    // A pasted Claude Project Sync gets the import preview instead of free-text extraction.
    if (looksLikeSync(t)) {
      sessionStorage.setItem("nos-sync-draft", t);
      setText("");
      close();
      router.push("/sync?from=capture");
      return;
    }
    const source = usedVoice ? "voice" : "manual";
    const client_id = newClientId();
    setPhase({ name: "thinking" });
    try {
      const res = await fetch("/api/capture", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: t, source, client_id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        enqueue(t, source, client_id);
        toast("Kept on this phone. Sign in and it will be sent.");
        close();
        router.push("/login");
        return;
      }
      if (!res.ok) throw new Error(data.error || "Server error");
      setText("");
      if (data.proposal) review(data.capture.id, data.proposal);
      else setPhase({ name: "failed", captureId: data.capture.id, error: data.capture.error ?? "Couldn't structure this" });
    } catch {
      // Network down or server unreachable: keep it on the device.
      enqueue(t, source, client_id);
      setText("");
      close();
      toast("Saved on this phone — it will sync when you're back online.");
    }
  }

  async function confirm() {
    if (phase.name !== "review") return;
    setSaving(true);
    const items = drafts.map((d) => {
      let title = d.title;
      phase.proposal.questions.forEach((q, qi) => {
        if (q.item_index === drafts.indexOf(d) && q.field !== "due_date" && d.answers[qi]) {
          title = q.field === "title" ? applyTitleAnswer(title, q.question, d.answers[qi]) : title;
        }
      });
      const extraNotes = phase.proposal.questions
        .map((q, qi) => ({ q, a: d.answers[qi] }))
        .filter(({ q, a }) => a && q.item_index === drafts.indexOf(d) && q.field !== "title" && q.field !== "due_date")
        .map(({ q, a }) => `${q.question} ${a}`);
      return {
        action: d.skip ? "skip" : d.duplicate && d.mergeMode === "merge" ? "merge" : "create",
        merge_into: d.duplicate?.id ?? null,
        type: d.type,
        title: title.trim() || "Untitled",
        notes: [d.notes, ...extraNotes].filter(Boolean).join("\n") || null,
        area: d.area,
        project_id: d.project_id,
        due_date: d.due_date,
        due_time: d.due_time,
        priority: d.priority,
        waiting_on: d.waiting_on,
        promised_to: d.promised_to,
        follow_up_on: d.type === "waiting" ? d.follow_up_on ?? d.due_date : d.follow_up_on,
        amount: d.amount != null && Number.isFinite(d.amount) ? d.amount : null,
        currency: d.amount != null ? d.currency ?? "EUR" : null,
        recurrence: d.recurrence,
        confidence: d.confidence,
      };
    });
    try {
      const res = await fetch(`/api/capture/${phase.captureId}/confirm`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't save");
      const parts = [
        data.created && `${data.created} saved`,
        data.merged && `${data.merged} updated`,
        data.memories && `${data.memories} remembered`,
      ].filter(Boolean);
      toast(parts.length ? parts.join(" · ") : "Nothing saved — it stays in your Inbox history");
      close();
      router.refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't save — your capture is safe in the Inbox");
    } finally {
      setSaving(false);
    }
  }

  async function discard() {
    if (phase.name === "review" || phase.name === "failed") {
      await fetch(`/api/capture/${phase.captureId}/discard`, { method: "POST" }).catch(() => undefined);
      router.refresh();
    }
    close();
  }

  const showFab = !path.startsWith("/login");

  return (
    <Ctx.Provider value={{ open, review }}>
      {children}

      {showFab && phase.name === "closed" && (
        <button
          onClick={() => open()}
          aria-label="Quick capture"
          className="fixed z-40 flex h-14 w-14 items-center justify-center rounded-full bg-choc text-ivory shadow-[0_8px_24px_-6px_rgba(63,43,34,0.45)] transition-transform active:scale-95"
          // Beside the content column on wide screens, not at the far edge of the window.
          style={{ bottom: "calc(var(--nav-h) + var(--safe-bottom) + 16px)", right: "max(1.25rem, calc((100vw - 42rem) / 2 + 1.25rem))" }}
        >
          <PlusIcon className="h-6 w-6" />
        </button>
      )}

      {phase.name !== "closed" && (
        <div ref={dialogRef} className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Capture">
          <div className="animate-fade absolute inset-0 bg-choc/30 backdrop-blur-[2px]" onClick={phase.name === "compose" ? close : undefined} />
          <div
            className="animate-sheet relative flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-[22px] bg-ivory shadow-2xl"
            style={{ paddingBottom: "max(var(--safe-bottom), 12px)" }}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-beige" />
            <header className="flex items-center justify-between px-5 pb-2 pt-3">
              <h2 className="label">
                {phase.name === "compose" && "Capture"}
                {phase.name === "thinking" && "Understanding…"}
                {phase.name === "review" && (phase.proposal.engine === "claude" ? "Here's what I understood" : "Here's what I understood · rules")}
                {phase.name === "failed" && "Saved, but not understood"}
              </h2>
              <button onClick={phase.name === "compose" ? close : discard} className="rounded-full p-2 text-cocoa hover:bg-cream" aria-label="Close">
                <CloseIcon className="h-5 w-5" />
              </button>
            </header>

            <div className="overflow-y-auto px-5 pb-3">
              {phase.name === "compose" && (
                <ComposeBox
                  inputRef={inputRef}
                  text={text}
                  setText={setText}
                  placeholder={placeholder.current}
                  onVoice={() => setUsedVoice(true)}
                  onSubmit={submit}
                />
              )}
              {phase.name === "thinking" && (
                <div className="space-y-3 py-2" aria-busy="true">
                  <div className="shimmer h-24 rounded-xl" />
                  <div className="shimmer h-10 w-2/3 rounded-xl" />
                </div>
              )}
              {phase.name === "review" && (
                <ProposalReview proposal={phase.proposal} drafts={drafts} setDrafts={setDrafts} meta={meta} />
              )}
              {phase.name === "failed" && (
                <p className="text-cocoa">
                  Your words are safe in the Inbox. I couldn&apos;t structure them right now ({phase.error}). You can retry from the AI tab.
                </p>
              )}
            </div>

            {phase.name === "compose" && (
              <footer className="flex items-center justify-end gap-2 border-t hairline px-5 pt-3">
                <button className="btn btn-primary" onClick={submit} disabled={!text.trim()}>
                  Capture
                </button>
              </footer>
            )}
            {phase.name === "review" && (
              <footer className="flex items-center justify-between gap-2 border-t hairline px-5 pt-3">
                <button className="btn btn-ghost" onClick={discard}>Discard</button>
                <button className="btn btn-primary min-w-32" onClick={confirm} disabled={saving || drafts.every((d) => d.skip)}>
                  {saving ? "Saving…" : "Save"}
                </button>
              </footer>
            )}
            {phase.name === "failed" && (
              <footer className="flex justify-end border-t hairline px-5 pt-3">
                <button className="btn btn-primary" onClick={() => { close(); router.refresh(); }}>OK</button>
              </footer>
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

// ───────────────────────── compose + voice ─────────────────────────

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}

function getRecognition(): SpeechRecognitionLike | null {
  if (typeof window === "undefined") return null;
  const W = window as unknown as Record<string, new () => SpeechRecognitionLike>;
  const C = W.SpeechRecognition || W.webkitSpeechRecognition;
  return C ? new C() : null;
}

function ComposeBox({
  inputRef, text, setText, placeholder, onVoice, onSubmit,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  text: string;
  setText: (t: string) => void;
  placeholder: string;
  onVoice: () => void;
  onSubmit: () => void;
}) {
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const rec = useRef<SpeechRecognitionLike | null>(null);
  const base = useRef("");

  useEffect(() => {
    setVoiceSupported(getRecognition() !== null);
  }, []);

  function toggleVoice() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = getRecognition();
    if (!r) return;
    // Step 1 is transcription only (in the browser). Step 2 — understanding — happens when you tap Capture.
    r.lang = navigator.language || "en-GB";
    r.interimResults = true;
    r.continuous = false;
    base.current = text ? text.trimEnd() + " " : "";
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setText(base.current + t);
    };
    r.onerror = (e) => setVoiceError(e.error === "not-allowed" ? "Microphone permission was denied." : "Voice input stopped.");
    r.onend = () => setListening(false);
    rec.current = r;
    setVoiceError(null);
    onVoice();
    setListening(true);
    r.start();
  }

  return (
    <div>
      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onSubmit();
        }}
        rows={4}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent font-serif text-[1.35rem] leading-snug text-choc outline-none placeholder:text-cocoa/40"
        aria-label="What's on your mind?"
      />
      <div className="flex items-center gap-3 pt-1 text-sm text-cocoa">
        {voiceSupported ? (
          <button
            type="button"
            onClick={toggleVoice}
            className={`flex items-center gap-2 rounded-full px-3 py-2 ${listening ? "bg-rose text-white" : "bg-cream text-cocoa"}`}
            aria-pressed={listening}
          >
            <MicIcon className="h-5 w-5" />
            {listening ? "Listening… tap to stop" : "Speak"}
          </button>
        ) : (
          <span className="text-xs text-cocoa">Tip: use the keyboard&apos;s microphone to dictate.</span>
        )}
        {voiceError && <span className="text-xs text-rose-deep">{voiceError}</span>}
        <span className="ml-auto text-xs text-cocoa">Write it however it comes. I&apos;ll sort it.</span>
      </div>
    </div>
  );
}
