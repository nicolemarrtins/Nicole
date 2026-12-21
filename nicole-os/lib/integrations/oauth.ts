import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Provider } from "./types";

/**
 * OAuth round-trip state: a random value (CSRF protection) plus the PKCE verifier, held in a
 * short-lived httpOnly cookie and checked on the way back.
 */
const COOKIE = "nos_oauth";

interface Pending {
  state: string;
  provider: Provider;
  verifier: string | null;
}

export async function beginOAuth(provider: Provider, verifier: string | null): Promise<string> {
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(COOKIE, Buffer.from(JSON.stringify({ state, provider, verifier } satisfies Pending)).toString("base64url"), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/integrations", maxAge: 600,
  });
  return state;
}

/** Returns the pending flow if `state` matches, and clears the cookie either way. */
export async function finishOAuth(state: string | null): Promise<Pending | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  jar.delete({ name: COOKIE, path: "/api/integrations" });
  if (!raw || !state) return null;
  try {
    const p = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Pending;
    const a = Buffer.from(p.state), b = Buffer.from(state);
    return a.length === b.length && timingSafeEqual(a, b) ? p : null;
  } catch {
    return null;
  }
}

/** The app's public origin, for redirect URIs. APP_URL wins (set it in production). */
export function appOrigin(req: Request): string {
  return (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");
}

export function settingsRedirect(req: Request, outcome: { ok: boolean; message: string }): Response {
  const u = new URL("/settings", appOrigin(req));
  u.searchParams.set(outcome.ok ? "connected" : "error", outcome.message.slice(0, 200));
  return Response.redirect(u, 303);
}
