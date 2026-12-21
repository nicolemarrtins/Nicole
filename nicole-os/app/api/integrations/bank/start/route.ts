import { NextResponse, type NextRequest } from "next/server";
import { getStore, storeMode } from "@/lib/store";
import { bankProvider } from "@/lib/integrations/bank";
import { appOrigin, beginOAuth, settingsRedirect } from "@/lib/integrations/oauth";
import { missingSetup } from "@/lib/integrations/sync";

/** GET → the regulated provider's consent flow, where Nicole picks her bank and signs in there. */
export async function GET(req: NextRequest) {
  await getStore();
  const missing = missingSetup("open_banking", storeMode());
  if (missing.length) return settingsRedirect(req, { ok: false, message: `Not configured on the server: ${missing.join(", ")}` });
  const state = await beginOAuth("open_banking", null);
  return NextResponse.redirect(bankProvider().authUrl(`${appOrigin(req)}/api/integrations/bank/callback`, state));
}
