import { NextResponse, type NextRequest } from "next/server";
import { getStore, storeMode } from "@/lib/store";
import { googleAuthUrl, pkcePair } from "@/lib/integrations/google";
import { appOrigin, beginOAuth, settingsRedirect } from "@/lib/integrations/oauth";
import { missingSetup } from "@/lib/integrations/sync";

/** GET /api/integrations/google/start?provider=gmail|google_calendar → Google's consent screen. */
export async function GET(req: NextRequest) {
  const provider = req.nextUrl.searchParams.get("provider");
  if (provider !== "gmail" && provider !== "google_calendar") return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
  await getStore(); // signed in?
  const missing = missingSetup(provider, storeMode());
  if (missing.length) return settingsRedirect(req, { ok: false, message: `Not configured on the server: ${missing.join(", ")}` });
  const { verifier, challenge } = pkcePair();
  const state = await beginOAuth(provider, verifier);
  return NextResponse.redirect(googleAuthUrl(provider, `${appOrigin(req)}/api/integrations/google/callback`, state, challenge));
}
