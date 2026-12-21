import type { NextRequest } from "next/server";
import { getStore, getToday } from "@/lib/store";
import { bankProvider } from "@/lib/integrations/bank";
import { encryptJSON } from "@/lib/integrations/crypto";
import { appOrigin, finishOAuth, settingsRedirect } from "@/lib/integrations/oauth";
import { syncProvider } from "@/lib/integrations/sync";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const pending = await finishOAuth(p.get("state"));
  if (!pending || pending.provider !== "open_banking") {
    return settingsRedirect(req, { ok: false, message: "That bank consent link expired or didn't match. Please try again." });
  }
  if (p.get("error")) return settingsRedirect(req, { ok: false, message: `Bank consent: ${p.get("error")}. Nothing was connected.` });
  const code = p.get("code");
  if (!code) return settingsRedirect(req, { ok: false, message: "No consent code came back. Nothing was connected." });
  try {
    const store = await getStore();
    const bank = bankProvider();
    const token = await bank.exchangeCode(code, `${appOrigin(req)}/api/integrations/bank/callback`);
    await store.deleteSyncedData("open_banking", true);
    await store.setSecret("open_banking", encryptJSON(token));
    await store.saveIntegration("open_banking", {
      status: "connected", mode: "live", account_label: `via ${bank.name}`, scopes: ["accounts", "transactions"], last_error: null, last_synced_at: null,
    });
    const first = await syncProvider(store, "open_banking", await getToday());
    return settingsRedirect(req, { ok: first.ok, message: first.ok ? `Bank connected. ${first.message}` : `Bank connected, but the first sync failed: ${first.message}` });
  } catch (e) {
    console.error("Bank connect failed", e);
    return settingsRedirect(req, { ok: false, message: e instanceof Error ? e.message : "Connecting failed." });
  }
}
