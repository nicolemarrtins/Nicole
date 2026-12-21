import "server-only";
import { addDays } from "@/lib/dates";
import { fromGoogleEvent } from "@/lib/events";
import type { Store } from "@/lib/store";
import { bankProvider } from "./bank";
import type { BankToken } from "./bank/types";
import { decryptJSON, encryptionConfigured, encryptJSON } from "./crypto";
import { processEmails } from "./email";
import { accessToken, getEmail, googleConfigured, IntegrationError, listEvents, listRecentEmails, revokeToken, type GoogleToken } from "./google";
import { mocksAllowed, sampleEmails, sampleEvents, sampleTransactions } from "./mock";
import { PROVIDER_LABEL, type Integration, type Provider } from "./types";
import { supabaseAdminConfigured } from "@/lib/supabaseAdmin";

export interface SyncOutcome {
  provider: Provider;
  ok: boolean;
  message: string;
}

interface When {
  today: string;
  tz: string;
}

/** What's missing before a live connection can be made. Empty = ready. */
export function missingSetup(provider: Provider, mode: "local" | "supabase"): string[] {
  const missing: string[] = [];
  if (provider === "open_banking") {
    if (!bankProvider().configured()) missing.push("TRUELAYER_CLIENT_ID", "TRUELAYER_CLIENT_SECRET");
  } else if (!googleConfigured()) missing.push("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET");
  if (!encryptionConfigured()) missing.push("TOKEN_ENCRYPTION_KEY");
  if (mode === "supabase" && !supabaseAdminConfigured()) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  return missing;
}

const CAL_WINDOW = (today: string) => ({ from: `${addDays(today, -2)}T00:00:00.000Z`, to: `${addDays(today, 61)}T00:00:00.000Z` });

export async function syncProvider(store: Store, provider: Provider, when: When): Promise<SyncOutcome> {
  const integ = (await store.listIntegrations()).find((i) => i.provider === provider);
  if (!integ || integ.status === "not_connected") return { provider, ok: false, message: `${PROVIDER_LABEL[provider]} isn't connected.` };
  if (integ.mode === "mock") return refreshSample(store, provider, when);

  try {
    const message = await runLive(store, provider, integ, when);
    await store.saveIntegration(provider, { status: "connected", last_synced_at: new Date().toISOString(), last_error: null });
    return { provider, ok: true, message };
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    console.error(`Sync failed for ${provider}:`, e);
    // Never pretend: the failure is stored and shown until a sync succeeds.
    await store.saveIntegration(provider, {
      status: "needs_attention",
      last_error: e instanceof IntegrationError && e.needsReconnect ? `${err} Reconnect to fix this.` : err,
    });
    return { provider, ok: false, message: err };
  }
}

async function runLive(store: Store, provider: Provider, integ: Integration, when: When): Promise<string> {
  if (provider === "gmail") {
    const token = await accessToken(store, "gmail");
    // Overlap an hour with the last run; already-seen emails are skipped by id.
    const after = integ.last_synced_at ? Math.floor(Date.parse(integ.last_synced_at) / 1000) - 3600 : null;
    const ids = await listRecentEmails(token, after, 25);
    const known = await store.knownEmailIds(ids);
    const messages = [];
    for (const id of ids) if (!known.has(id)) messages.push(await getEmail(token, id));
    const r = await processEmails(store, messages, when, { mock: false });
    return r.looked
      ? `Read ${r.looked} new email${r.looked === 1 ? "" : "s"}: ${r.proposed} suggestion${r.proposed === 1 ? "" : "s"} to review, ${r.skipped} needed nothing.`
      : "No new email.";
  }
  if (provider === "google_calendar") {
    const token = await accessToken(store, "google_calendar");
    const w = CAL_WINDOW(when.today);
    const events = (await listEvents(token, w.from, w.to)).map((e) => fromGoogleEvent(e)).filter((e) => e !== null);
    const r = await store.replaceEvents(w, events, false);
    return `${events.length} event${events.length === 1 ? "" : "s"} in the next two months (${r.added} new, ${r.removed} removed).`;
  }
  const bank = bankProvider();
  const blob = await store.getSecret("open_banking");
  if (!blob) throw new IntegrationError("Not connected", true);
  let tok = decryptJSON<BankToken>(blob);
  if (tok.expires_at - 60_000 < Date.now()) {
    tok = await bank.refresh(tok);
    await store.setSecret("open_banking", encryptJSON(tok));
  }
  const from = integ.last_synced_at ? addDays(integ.last_synced_at.slice(0, 10), -5) : addDays(when.today, -90);
  const tx = await bank.transactions(tok.access_token, from, when.today);
  const added = await store.upsertTransactions(tx);
  return `${added} new transaction${added === 1 ? "" : "s"}.`;
}

// ───────────────────────── sample data (MOCK) ─────────────────────────

async function refreshSample(store: Store, provider: Provider, when: When): Promise<SyncOutcome> {
  const message = await writeSample(store, provider, when);
  await store.saveIntegration(provider, { last_synced_at: new Date().toISOString(), last_error: null });
  return { provider, ok: true, message: `Sample data (MOCK): ${message}` };
}

async function writeSample(store: Store, provider: Provider, when: When): Promise<string> {
  if (provider === "gmail") {
    const r = await processEmails(store, sampleEmails(when.today), when, { mock: true });
    return r.looked ? `${r.proposed} suggestion${r.proposed === 1 ? "" : "s"} from ${r.looked} sample emails.` : "no new sample emails.";
  }
  if (provider === "google_calendar") {
    const events = sampleEvents(when.today, when.tz);
    const w = CAL_WINDOW(when.today);
    await store.replaceEvents(w, events, true);
    return `${events.length} sample events.`;
  }
  const added = await store.upsertTransactions(sampleTransactions(when.today));
  return `${added} sample transactions.`;
}

export async function loadSample(store: Store, provider: Provider, when: When): Promise<SyncOutcome> {
  const integ = (await store.listIntegrations()).find((i) => i.provider === provider);
  if (!mocksAllowed(store.mode)) return { provider, ok: false, message: "Sample data is only available in DEV MODE or with NICOLE_ENABLE_MOCKS=1." };
  if (integ && integ.status !== "not_connected" && integ.mode === "live") {
    return { provider, ok: false, message: "A real account is connected. Disconnect it before loading sample data." };
  }
  await store.saveIntegration(provider, { status: "connected", mode: "mock", account_label: "Sample data", scopes: null, last_error: null });
  return refreshSample(store, provider, when);
}

/**
 * Disconnect: revoke at the provider where possible, delete the token, and remove what was
 * synced (events, transactions, unreviewed email suggestions). Accepted items stay.
 */
export async function disconnect(store: Store, provider: Provider): Promise<void> {
  const integ = (await store.listIntegrations()).find((i) => i.provider === provider);
  if (integ?.mode === "live") {
    const blob = await store.getSecret(provider).catch(() => null);
    if (blob && provider !== "open_banking") {
      try {
        const tok = decryptJSON<GoogleToken>(blob);
        await revokeToken(tok.refresh_token);
      } catch {
        // Token unreadable: deleting it below still disconnects Nicole OS.
      }
    }
    await store.setSecret(provider, null);
  }
  await store.deleteSyncedData(provider, false);
  await store.saveIntegration(provider, { status: "not_connected", mode: "live", account_label: null, scopes: null, last_error: null });
}
