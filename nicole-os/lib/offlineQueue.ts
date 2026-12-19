"use client";

/**
 * Offline-friendly capture: if the network is down, the text is kept on the
 * device and sent when the connection returns. Each entry has a client_id so a
 * resend can never create a second capture on the server.
 */

const KEY = "nicole-os.capture-queue.v1";

export interface QueuedCapture {
  client_id: string;
  text: string;
  source: "manual" | "voice";
  queued_at: string;
}

export function readQueue(): QueuedCapture[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedCapture[]) {
  localStorage.setItem(KEY, JSON.stringify(q));
  window.dispatchEvent(new Event("nicole-os:queue"));
}

export function enqueue(text: string, source: "manual" | "voice", client_id = newClientId()): QueuedCapture {
  const entry = { client_id, text, source, queued_at: new Date().toISOString() };
  writeQueue([...readQueue().filter((e) => e.client_id !== client_id), entry]);
  return entry;
}

export function newClientId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

let flushing = false;

/** Send queued captures. Returns how many were delivered. */
export async function flushQueue(): Promise<number> {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const entry of readQueue()) {
      try {
        const res = await fetch("/api/capture", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: entry.text, source: entry.source, client_id: entry.client_id }),
        });
        // Keep it queued on server errors or auth problems; drop only once stored.
        if (!res.ok) break;
        writeQueue(readQueue().filter((e) => e.client_id !== entry.client_id));
        sent++;
      } catch {
        break; // still offline
      }
    }
  } finally {
    flushing = false;
  }
  return sent;
}
