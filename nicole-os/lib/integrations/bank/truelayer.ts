import "server-only";
import { IntegrationError } from "../google";
import type { NewTransaction } from "../types";
import type { BankProvider, BankToken } from "./types";

/**
 * TrueLayer Data API (account information under PSD2 / FCA regulation).
 * Written against TrueLayer's public Data API v1 documentation; it has NOT been run against
 * TrueLayer yet because no credentials are configured here. Verify in their sandbox first
 * (TRUELAYER_ENV=sandbox) before connecting a real bank.
 *
 * Least privilege: only `accounts transactions offline_access`. No identity (`info`),
 * no balances, no cards, no payments.
 */
const env = () => (process.env.TRUELAYER_ENV === "live" ? "live" : "sandbox");
const AUTH = () => (env() === "live" ? "https://auth.truelayer.com" : "https://auth.truelayer-sandbox.com");
const API = () => (env() === "live" ? "https://api.truelayer.com" : "https://api.truelayer-sandbox.com");
const SCOPES = "accounts transactions offline_access";

async function token(body: Record<string, string>): Promise<BankToken> {
  const res = await fetch(`${AUTH()}/connect/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.TRUELAYER_CLIENT_ID!, client_secret: process.env.TRUELAYER_CLIENT_SECRET!, ...body,
    }),
  });
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = String(d.error ?? res.status);
    throw new IntegrationError(`Bank connection failed (${err})`, err === "invalid_grant");
  }
  return {
    access_token: String(d.access_token),
    refresh_token: d.refresh_token ? String(d.refresh_token) : null,
    expires_at: Date.now() + Number(d.expires_in ?? 3600) * 1000,
  };
}

async function get<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${API()}${path}`, { headers: { authorization: `Bearer ${accessToken}` } });
  if (res.status === 401 || res.status === 403) {
    // PSD2 consents expire (typically every 90–180 days): Nicole must re-confirm with her bank.
    throw new IntegrationError("Your bank consent has expired or was withdrawn. Reconnect to renew it.", true);
  }
  if (!res.ok) throw new IntegrationError(`Bank provider error ${res.status}`);
  return (await res.json()) as T;
}

interface TLTransaction {
  transaction_id: string;
  normalised_provider_transaction_id?: string;
  timestamp: string;
  description?: string;
  merchant_name?: string;
  amount: number;
  currency: string;
  transaction_type?: string;
  transaction_category?: string;
}

export const truelayer: BankProvider = {
  id: "truelayer",
  name: "TrueLayer",
  configured: () => Boolean(process.env.TRUELAYER_CLIENT_ID && process.env.TRUELAYER_CLIENT_SECRET),
  authUrl(redirectUri, state) {
    const providers = process.env.TRUELAYER_PROVIDERS || (env() === "sandbox" ? "uk-cs-mock" : "");
    const p = new URLSearchParams({
      response_type: "code", client_id: process.env.TRUELAYER_CLIENT_ID!, scope: SCOPES, redirect_uri: redirectUri, state,
    });
    if (providers) p.set("providers", providers);
    return `${AUTH()}/?${p}`;
  },
  exchangeCode: (code, redirectUri) => token({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  async refresh(t) {
    if (!t.refresh_token) throw new IntegrationError("Bank consent can't be refreshed. Reconnect.", true);
    const next = await token({ grant_type: "refresh_token", refresh_token: t.refresh_token });
    return { ...next, refresh_token: next.refresh_token ?? t.refresh_token };
  },
  async transactions(accessToken, from, to) {
    const accounts = await get<{ results: { account_id: string; display_name?: string }[] }>("/data/v1/accounts", accessToken);
    const out: NewTransaction[] = [];
    for (const a of accounts.results ?? []) {
      const q = new URLSearchParams({ from, to });
      const tx = await get<{ results: TLTransaction[] }>(`/data/v1/accounts/${encodeURIComponent(a.account_id)}/transactions?${q}`, accessToken);
      for (const t of tx.results ?? []) {
        // TrueLayer reports debits as negative amounts; normalise in case a provider doesn't.
        const signed = t.transaction_type === "DEBIT" ? -Math.abs(t.amount) : t.transaction_type === "CREDIT" ? Math.abs(t.amount) : t.amount;
        out.push({
          provider_ref: `truelayer:${t.normalised_provider_transaction_id ?? t.transaction_id}`,
          account: a.display_name ?? null,
          booked_on: t.timestamp.slice(0, 10),
          amount: Math.round(signed * 100) / 100,
          currency: (t.currency || "EUR").toUpperCase(),
          merchant: (t.merchant_name || t.description || "").trim().slice(0, 200) || null,
          category: t.transaction_category ?? null,
          is_mock: false,
        });
      }
    }
    return out;
  },
};
