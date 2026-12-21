import type { NextRequest } from "next/server";
import { getStore, getToday } from "@/lib/store";
import { encryptJSON } from "@/lib/integrations/crypto";
import { exchangeCode, GOOGLE_SCOPES } from "@/lib/integrations/google";
import { appOrigin, finishOAuth, settingsRedirect } from "@/lib/integrations/oauth";
import { syncProvider } from "@/lib/integrations/sync";
import { PROVIDER_LABEL } from "@/lib/integrations/types";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const pending = await finishOAuth(p.get("state"));
  if (!pending || (pending.provider !== "gmail" && pending.provider !== "google_calendar") || !pending.verifier) {
    return settingsRedirect(req, { ok: false, message: "That sign-in link expired or didn't match. Please try connecting again." });
  }
  if (p.get("error")) return settingsRedirect(req, { ok: false, message: `Google: ${p.get("error")}. Nothing was connected.` });
  const code = p.get("code");
  if (!code) return settingsRedirect(req, { ok: false, message: "Google didn't return a code. Nothing was connected." });

  try {
    const store = await getStore();
    const { token, email } = await exchangeCode(code, pending.verifier, `${appOrigin(req)}/api/integrations/google/callback`);
    const needed = GOOGLE_SCOPES[pending.provider].filter((s) => s.startsWith("https://"));
    if (!needed.every((s) => token.scope.split(" ").includes(s))) {
      return settingsRedirect(req, { ok: false, message: `${PROVIDER_LABEL[pending.provider]} access wasn't granted. Tick the permission box on Google's screen to connect.` });
    }
    // Replacing sample data with a real account: remove the samples first.
    await store.deleteSyncedData(pending.provider, true);
    await store.setSecret(pending.provider, encryptJSON(token));
    await store.saveIntegration(pending.provider, {
      status: "connected", mode: "live", account_label: email, scopes: token.scope.split(" "), last_error: null, last_synced_at: null,
    });
    const first = await syncProvider(store, pending.provider, await getToday());
    return settingsRedirect(req, { ok: true, message: `${PROVIDER_LABEL[pending.provider]} connected. ${first.message}` });
  } catch (e) {
    console.error("Google connect failed", e);
    return settingsRedirect(req, { ok: false, message: e instanceof Error ? e.message : "Connecting failed." });
  }
}
