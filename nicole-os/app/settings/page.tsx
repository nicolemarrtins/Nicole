import Link from "next/link";
import { loadPage } from "@/lib/page";
import { claudeConfigured, CLAUDE_MODEL } from "@/lib/ai/extract";
import { getTimeZone } from "@/lib/store";
import { PageTitle, Section } from "@/components/Section";
import { SignOut } from "@/components/SignOut";

export const dynamic = "force-dynamic";

type State = "live" | "dev" | "off" | "planned";
const STYLE: Record<State, string> = {
  live: "bg-sage-wash text-sage-deep",
  dev: "bg-gold-wash text-gold",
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

export default async function Settings() {
  const { store } = await loadPage();
  const tz = await getTimeZone();
  const ai = claudeConfigured();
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
          <Row name="Timezone" state="live" label={tz} detail="Taken from the device you're using. Decides what “today” and “overdue” mean." />
        </ul>
      </Section>

      <Section title="Connections">
        <ul className="divide-y divide-line">
          <Row name="Gmail (personal)" state="planned" label="Not connected" detail="Phase 3 · read-only OAuth. Detected bills, bookings and renewals will be suggested, never auto-added." />
          <Row name="Google Calendar" state="planned" label="Not connected" detail="Phase 3 · events shown beside tasks, kept separate from to-dos." />
          <Row name="Bank (Open Banking)" state="planned" label="Not connected" detail="Phase 3 · through a regulated PSD2 provider. Nicole OS never sees or stores bank passwords." />
          <Row name="Claude Project Sync" state="planned" label="Phase 4" detail="Paste a “Nicole OS Sync” from a Claude project to import tasks, deadlines, risks and waiting-fors." />
          <Row name="Notifications" state="planned" label="Not set up" detail="Phase 3 · Web Push for the installed iPhone app (iOS 16.4+), only for things that genuinely need you." />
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
