import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { decryptJSON, encryptJSON } from "./crypto";
import type { Provider } from "./types";
import type { Store } from "@/lib/store";

/**
 * Google OAuth 2.0 (authorization code + PKCE) and the two read-only APIs Nicole OS uses.
 * Least privilege: Gmail and Calendar are separate grants, each read-only.
 * Docs: developers.google.com/identity/protocols/oauth2/web-server
 */

export const GOOGLE_SCOPES: Record<"gmail" | "google_calendar", string[]> = {
  gmail: ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"],
  google_calendar: ["openid", "email", "https://www.googleapis.com/auth/calendar.readonly"],
};

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export interface GoogleToken {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch ms
  scope: string;
}

export class IntegrationError extends Error {
  /** needsReconnect: the grant was revoked or expired; only Nicole can fix it by reconnecting. */
  constructor(message: string, readonly needsReconnect = false) {
    super(message);
  }
}

export function pkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function googleAuthUrl(provider: "gmail" | "google_calendar", redirectUri: string, state: string, challenge: string): string {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES[provider].join(" "),
    access_type: "offline",  // a refresh token, so sync works without Nicole present
    prompt: "consent",       // Google only returns a refresh token on consent
    include_granted_scopes: "false",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...body,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = String(data.error ?? res.status);
    throw new IntegrationError(`Google sign-in failed (${err})`, err === "invalid_grant");
  }
  return data;
}

export async function exchangeCode(code: string, verifier: string, redirectUri: string): Promise<{ token: GoogleToken; email: string | null }> {
  const d = await tokenRequest({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri });
  if (!d.refresh_token) throw new IntegrationError("Google didn't return a refresh token. Remove Nicole OS from your Google account's third-party access and connect again.");
  return {
    token: {
      access_token: String(d.access_token), refresh_token: String(d.refresh_token),
      expires_at: Date.now() + Number(d.expires_in ?? 3600) * 1000, scope: String(d.scope ?? ""),
    },
    email: emailFromIdToken(typeof d.id_token === "string" ? d.id_token : null),
  };
}

/**
 * The id_token comes straight from Google's token endpoint over TLS, so per OpenID Connect
 * Core §3.1.3.7 its signature needn't be re-verified. Only used as a display label.
 */
function emailFromIdToken(idToken: string | null): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

export async function revokeToken(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => undefined);
}

/** A valid access token for this provider, refreshed (and re-saved) if it has expired. */
export async function accessToken(store: Store, provider: Provider): Promise<string> {
  const blob = await store.getSecret(provider);
  if (!blob) throw new IntegrationError("Not connected", true);
  const tok = decryptJSON<GoogleToken>(blob);
  if (tok.expires_at - 60_000 > Date.now()) return tok.access_token;
  const d = await tokenRequest({ grant_type: "refresh_token", refresh_token: tok.refresh_token });
  const next: GoogleToken = {
    ...tok, access_token: String(d.access_token), expires_at: Date.now() + Number(d.expires_in ?? 3600) * 1000,
  };
  await store.setSecret(provider, encryptJSON(next));
  return next.access_token;
}

async function api<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new IntegrationError("Google rejected the access token", true);
  if (res.status === 403) {
    const body = await res.text();
    throw new IntegrationError(`Google refused the request (403). ${/insufficient/i.test(body) ? "Permission missing — reconnect." : "Check the API is enabled in Google Cloud."}`, /insufficient/i.test(body));
  }
  if (!res.ok) throw new IntegrationError(`Google API error ${res.status}`);
  return (await res.json()) as T;
}

// ───────────────────────── Gmail (read-only) ─────────────────────────

export interface EmailMessage {
  id: string;
  subject: string;
  from: string;
  date: string | null; // ISO
  text: string;
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

/** Recent personal mail, skipping Promotions/Social/Forums. `after` = epoch seconds. */
export async function listRecentEmails(token: string, after: number | null, max = 25): Promise<string[]> {
  const q = [after ? `after:${after}` : "newer_than:7d", "-category:promotions", "-category:social", "-category:forums", "-in:chats", "-in:sent"].join(" ");
  const d = await api<{ messages?: { id: string }[] }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${max}&q=${encodeURIComponent(q)}`, token,
  );
  return (d.messages ?? []).map((m) => m.id);
}

export async function getEmail(token: string, id: string): Promise<EmailMessage> {
  const d = await api<{ id: string; internalDate?: string; payload?: GmailPart & { headers?: { name: string; value: string }[] } }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`, token,
  );
  const h = (n: string) => d.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
  return {
    id: d.id,
    subject: h("subject"),
    from: h("from"),
    date: d.internalDate ? new Date(Number(d.internalDate)).toISOString() : null,
    text: bodyText(d.payload ?? {}),
  };
}

function bodyText(part: GmailPart): string {
  const plain = findPart(part, "text/plain");
  if (plain) return decode(plain);
  const html = findPart(part, "text/html");
  return html ? htmlToText(decode(html)) : "";
}
function findPart(p: GmailPart, mime: string): string | null {
  if (p.mimeType === mime && p.body?.data) return p.body.data;
  for (const c of p.parts ?? []) {
    const f = findPart(c, mime);
    if (f) return f;
  }
  return null;
}
const decode = (b64: string) => Buffer.from(b64, "base64url").toString("utf8");

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
}

// ───────────────────────── Google Calendar (read-only) ─────────────────────────

export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

export async function listEvents(token: string, timeMin: string, timeMax: string): Promise<GoogleEvent[]> {
  const out: GoogleEvent[] = [];
  let page: string | undefined;
  for (let i = 0; i < 5; i++) {
    const p = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "250" });
    if (page) p.set("pageToken", page);
    const d = await api<{ items?: GoogleEvent[]; nextPageToken?: string }>(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${p}`, token,
    );
    out.push(...(d.items ?? []));
    page = d.nextPageToken;
    if (!page) break;
  }
  return out;
}
