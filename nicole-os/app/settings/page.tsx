import Link from "next/link";
import { loadPage } from "@/lib/page";
import { claudeConfigured, CLAUDE_MODEL } from "@/lib/ai/extract";
import { getTimeZone } from "@/lib/store";
import { PageTitle, Section } from "@/components/Section";
import { SignOut } from "@/components/SignOut";
import { ConnectFlash, ConnectionCard, NotificationsCard, type ConnectionView } from "@/components/Connections";
import { mocksAllowed } from "@/lib/integrations/mock";
import { missingSetup } from "@/lib/integrations/sync";
import { pushConfigured } from "@/lib/push";
import { InstallHint } from "@/components/AppStatus";

export const dynamic = "force-dynamic";

type State = "live" | "dev" | "off" | "planned";
const STYLE: Record<State, string> = {
  live: "bg-sage-wash text-sage-deep",
  dev: "bg-gold-wash text-gold-deep",
  off: "bg-rose-wash text-rose-deep",
  planned: "bg-cream text-cocoa",
};

function Row({ name, state, label, detail }: { name: string; state: State; label: string; detail: string }) {
  return (
    <li className="py-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-choc">{name}</span>
        <span className={`chip ${STYLE[state]}`}>{label}</span>
      </div>
      <p className="mt-1 text-[0.82rem] leading-relaxed text-cocoa">{detail}</p>
    </li>
  );
}

export default async function Settings({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const { store } = await loadPage();
  const flash = await searchParams;
  const ai = claudeConfigured();
  const integrations = await store.listIntegrations();
  const view = (provider: ConnectionView["provider"], name: string, what: string, privacy: string, connectHref: string): ConnectionView => ({
    provider, name, what, privacy, connectHref,
    integration: integrations.find((i) => i.provider === provider) ?? null,
    missing: missingSetup(provider, store.mode),
    sampleAllowed: mocksAllowed(store.mode),
  });
  const connections = [
    view("gmail", "Gmail (personal)",
      "Bills, bookings, renewals and requests become suggestions in your review inbox. Nothing is added until you accept it.",
      `Read-only. New mail outside Promotions/Social is checked; emails that need nothing are noted by subject only.${ai ? " Emails that look actionable are read by Claude to structure them." : ""}`,
      "/api/integrations/google/start?provider=gmail"),
    view("google_calendar", "Google Calendar",
      "Your events appear beside tasks on Home, in the briefing and the weekly reset. They stay events, never to-dos.",
      "Read-only, primary calendar, the next two months.",
      "/api/integrations/google/start?provider=google_calendar"),
    view("open_banking", "Bank (Open Banking)",
      "Spots when a payment you're tracking has gone out, and repeating charges you aren't tracking. You confirm everything.",
      "Through TrueLayer, a regulated provider. You sign in on your bank's own pages; Nicole OS never sees or stores bank passwords, and can only read accounts and transactions — it can't move money. Consent expires every few months and you can withdraw it any time.",
      "/api/integrations/bank/start"),
  ];
  const tz = await getTimeZone();
  return (
    <main>
      <Link href="/" className="label inline-block pt-3">← Home</Link>
      <PageTitle title="Settings" />

      <Section title="This installation">
        <ul className="divide-y divide-line">
          <Row
            name="Database"
            state={store.mode === "supabase" ? "live" : "dev"}
            label={store.mode === "supabase" ? "Supabase" : "DEV MODE"}
            detail={
              store.mode === "supabase"
                ? `Signed in as ${store.userEmail ?? "you"}. Data is in Postgres, protected by row-level security.`
                : "Data is in a local JSON file (.data/dev-db.json) with no sign-in. Fine for trying it out; set up Supabase before storing real life data."
            }
          />
          <Row
            name="Understanding (AI)"
            state={ai ? "live" : "dev"}
            label={ai ? "Claude" : "Rules only"}
            detail={
              ai
                ? `Captures are structured by Claude (${CLAUDE_MODEL}). If Claude is unavailable, the built-in rules take over and say so.`
                : "No ANTHROPIC_API_KEY set. Captures are structured by built-in rules: good with dates, areas and common phrasing, weaker with nuance."
            }
          />
          <li className="py-3.5">
            <span className="text-choc">Home Screen app</span>
            <div className="mt-1"><InstallHint always /></div>
          </li>
          <Row name="Timezone" state="live" label={tz} detail="Taken from the device you're using. Decides what “today” and “overdue” mean." />
        </ul>
      </Section>

      {(flash.connected || flash.error) && <ConnectFlash ok={Boolean(flash.connected)} message={(flash.connected ?? flash.error)!} />}

      <Section title="Connections">
        <ul className="divide-y divide-line">
          {connections.map((c) => <ConnectionCard key={c.provider} c={c} />)}
          <NotificationsCard vapidKey={pushConfigured() ? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY! : null} />
          <Row name="Claude Project Sync" state="live" label="Ready" detail="Paste a “Nicole OS Sync” from a Claude project to import tasks, deadlines, risks and waiting-fors. Works offline from Claude — no connection to work systems. Open it from Ask → Claude Project Sync." />
          <Row name="SMS / iMessage" state="off" label="Not possible" detail="iPhone apps and web apps can't read your messages. Nicole OS doesn't depend on it and won't pretend to." />
        </ul>
      </Section>

      <Section title="Install on iPhone">
        <p className="py-3 text-[0.92rem] leading-relaxed text-cocoa">
          Open this page in Safari, tap the Share button, then <strong className="text-choc">Add to Home Screen</strong>. Nicole OS
          then opens full-screen like an app.
        </p>
      </Section>

      {store.mode === "supabase" && <SignOut />}
    </main>
  );
}
