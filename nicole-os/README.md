# Nicole OS

> One place that remembers my life for me.

A mobile-first personal operating system: dump a thought in plain language, and Nicole OS
works out what it is (task, payment, renewal, promise, waiting-for, or a fact to remember),
files it in the right area of life, checks it isn't a duplicate, and shows it at the right time.

Design and decisions: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## What works now (all five phases)

| | |
|---|---|
| **Quick capture** | The + button (and the "What's on your mind?" line on Home). Type or speak. Several lines become several items. |
| **Understanding** | Claude structures each capture into type, area, project, date/time, priority, and who it involves. Without a Claude key, or if Claude fails, built-in rules do it and the sheet says so. |
| **Confirm, don't fill in forms** | You see what was understood and save with one tap. Questions appear only when they matter ("Which insurance?", "When is it due?"). If Nicole OS already knows the answer from a memory or another item, it fills it in and doesn't ask. |
| **Nothing lost** | Raw words are stored before the AI runs. Failed or unconfirmed captures wait in the Inbox (AI tab). Offline captures stay on the phone and sync when you're back online, without duplicates. |
| **Duplicate detection** | "Electricity bill due 30 Dec" is recognised as the "Pay electricity bill" you already have. You choose: update that one, or add it as new. |
| **Facts vs actions** | "Remember that my mortgage fixed rate ends in May 2027" becomes a memory, not a task. |
| **Home** | Greeting, a one-line summary, then Needs attention, Today, Money, Waiting for, Work, This week, and your areas. Each item appears once. |
| **Tasks** | Today / Upcoming / Waiting / No date / Done. Tap the circle to complete (with Undo); tap the row to edit. |
| **Money Radar** | What's due in the next 7 days with known totals, monthly commitments from repeating payments, large payments ahead, recurring subscriptions. "Rent €950 every month on the 1st" is understood as an amount, a currency and a repeat. No financial advice. |
| **Repeating items** | Daily to yearly. Completing one creates the next; Undo takes it back. |
| **What am I forgetting?** | Each finding is labelled **Confirmed** (stated in your records), **Possible** (a pattern worth checking) or **Inferred** (a guess, said as one), and says why. |
| **Briefing, check-in, weekly reset** | Morning briefing, evening check-in (Done / Tomorrow / Another day / Drop it — nothing is completed without your tap) and a weekly reset. Home suggests the right one for the time of day. |
| **Ask Nicole OS** | "What do I need to pay this month?", "What am I waiting for?", "When is my next insurance payment?" Every answer lists the records it came from. Uses Claude when configured, otherwise built-in rules (and says which). |
| **Waiting for** | Follow-up dates, "I followed up — remind me again in 3 days", and nudges when a waiting-for has gone quiet. |
| **Gmail** | Read-only. New mail is checked for bills, bookings, renewals and requests; those become suggestions in the review inbox (*From Gmail*). Nothing is added until you accept it. Mail that needs nothing is noted by subject only. |
| **Google Calendar** | Read-only. Events appear beside tasks on Home, in the briefing, the weekly reset and the assistant's answers. They stay events, never to-dos. |
| **Bank (Open Banking)** | Through TrueLayer, a regulated provider: you sign in on your bank's pages, Nicole OS only reads accounts and transactions. It suggests "looks paid" when a debit matches a payment you track, and spots repeating charges you aren't tracking. You confirm every suggestion. |
| **Notifications** | Web Push on the Home Screen app (iOS 16.4+): one morning summary if there's something worth saying, a nudge only for urgent items, an evening check-in reminder. Nothing 22:00–08:00, never the same thing twice. |
| **Try it without accounts** | Each connection has *Try with sample data*, clearly labelled **MOCK · sample data** and **Sample** everywhere it shows, removable in one tap. |
| **Claude Project Sync** | For work, without touching your employer's systems. Copy the *Sync prompt* (Ask → Claude Project Sync), paste it at the end of a Claude project conversation, paste Claude's answer into Nicole OS (the Sync page or quick capture). You get an **import preview** — "2 tasks · 1 deadline · 1 milestone · 1 waiting-for item…" — with **Add all**, **Review individually** and **Discard**. Duplicates are recognised (same project, or anywhere by title and date), a moved date becomes an update, "DONE" lines mark the matching task done, and items from an earlier sync that weren't mentioned are listed but left open unless you tick them. A month alone ("February") is never turned into a day. Lines it can't place are listed, never dropped. Every pasted sync is kept verbatim in Sync history; every imported item records *Source: Claude Sync*, the original line and the import. |
| **Areas & projects** | Home, Money, Admin, Work, Pets, Personal, Self, Projects. Each has open items, projects and memories. Projects show actions, waiting-fors, milestones, risks and decisions. |
| **PWA** | Installable on iPhone (Share → Add to Home Screen — Home shows the two steps until you install or dismiss them; browsers with an install prompt get a button). Runs full screen, respects safe areas, has an offline page, and a banner says when you're offline and how many captures are waiting on the phone. |
| **First run, loading, errors** | A new account gets a *Start here* card with example captures to try. Pages show a skeleton while loading. If a page fails, it says your data is safe and offers a retry. |
| **Accessibility** | Every page and sheet passes an axe-core audit (WCAG 2 AA) with no violations, with and without data: text contrast is at least 4.5:1, keyboard focus is always visible, there's a skip link, sheets close with Escape, keep Tab inside and return focus, tap targets are at least 44 px, status messages are announced, and animations stop when *Reduce Motion* is on. |
| **Auth & security** | Supabase magic link (no passwords). Row-level security on every table. API keys are server-only. |

## Mocked, not connected, or later

* **DEV MODE.** Without Supabase settings the app keeps its data in a local JSON file with no sign-in, and
  shows a **DEV MODE** badge. This is for trying the app out, not for real personal data.
* **Gmail, Calendar, bank and notifications need credentials** (below). Without them Settings says
  *Not configured* and names what's missing; the sample data is labelled MOCK and never presented as live.
* **TrueLayer has not been tested against the real service yet** (no credentials were available while
  building). The code follows TrueLayer's Data API documentation; verify it in their sandbox before
  connecting a real bank. Google OAuth was exercised against Google's real endpoints up to the token
  exchange (with a fake client, which Google correctly rejected).
* **Scheduled sync and reminders** run from `/api/cron/sync`. On Vercel's free plan cron runs once a day
  (08:15 UTC, set in `vercel.json`); hourly reminders need a paid plan or another scheduler calling the
  same URL with the `CRON_SECRET`. "Sync now" in Settings works any time.
* **Claude Project Sync is deliberately copy-and-paste.** There's no connection to Claude or to work systems;
  the parser is deterministic and needs no API key. Text that isn't a sync is refused with a pointer to quick capture.
* **SMS / iMessage:** not possible for iPhone or web apps. Nicole OS doesn't rely on it.

## Run it locally

```bash
cd nicole-os
npm install
npm run dev          # http://localhost:3000 — DEV MODE, rules-only AI
npm test             # date/amount parsing, rules, dedupe, intelligence, assistant
```

To use Claude locally, put `ANTHROPIC_API_KEY=...` in `nicole-os/.env.local`.

## Set it up for real (about 15 minutes)

### 1. Supabase (database + sign-in)

1. Create a project at [supabase.com](https://supabase.com) (choose an EU region if you're in Europe).
2. In the project, open **SQL Editor**, paste the contents of `supabase/migrations/0001_init.sql`, and run it.
   This creates the tables, row-level security, and the eight areas for each new user.
   Then run `supabase/migrations/0002_money_recurrence.sql`, `0003_integrations.sql` and `0004_claude_sync.sql` the same way, in order.
3. In **Authentication → URL Configuration**, set **Site URL** to your app's address
   (e.g. `https://nicole-os.vercel.app`) and add `https://<your-address>/auth/callback` to **Redirect URLs**.
4. In **Authentication → Providers → Email**, keep email enabled. Optional: turn off new sign-ups once
   your own account exists, so nobody else can register.
5. From **Project Settings → API**, copy the **Project URL** and the **anon public** key.

### 2. Claude (understanding layer)

Create an API key in the [Claude Console](https://platform.claude.com) and keep it for step 3.
Captures use Claude Opus 5.5 at low effort; each capture is one short request.
Refusal fallback is enabled, so if a safety check declines a capture the API retries it on another
model in the same call.

### 3. Deploy on Vercel

1. Import this GitHub repository in [Vercel](https://vercel.com) and set **Root Directory** to `nicole-os`.
2. Add environment variables:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL from step 1 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key from step 1 |
   | `ANTHROPIC_API_KEY` | key from step 2 (server-only, never exposed to the browser) |

3. Deploy. A production build refuses to start in DEV MODE, so a missing Supabase setting fails loudly
   instead of silently storing data in a temporary file.

### 4. Connections (optional, any time later)

Common to all: set `APP_URL` to your address, `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`) and
`SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API → service_role; server-only). Tokens are
encrypted and kept in a table the browser cannot read.

**Gmail and Google Calendar**
1. In [Google Cloud Console](https://console.cloud.google.com), create a project, enable the **Gmail API**
   and **Google Calendar API**.
2. **OAuth consent screen**: External, add yourself as a test user, scopes `gmail.readonly` and
   `calendar.readonly`. (In "Testing" mode Google expires the grant after 7 days, and Settings will ask you to
   reconnect; publishing the app removes that but Google requires verification for Gmail scopes.)
3. **Credentials → OAuth client ID → Web application**, redirect URI
   `https://<your-address>/api/integrations/google/callback`.
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, redeploy, then Settings → Gmail → Connect.

**Bank (TrueLayer, Open Banking)**
1. Sign up at [console.truelayer.com](https://console.truelayer.com). Start in **sandbox**.
2. Add redirect URI `https://<your-address>/api/integrations/bank/callback`.
3. Set `TRUELAYER_CLIENT_ID`, `TRUELAYER_CLIENT_SECRET`, `TRUELAYER_ENV=sandbox`. Connect, and use the
   sandbox's mock bank to check transactions appear. Then switch to `live`, set `TRUELAYER_PROVIDERS` for your
   country (from the console), and connect your real bank. You never give Nicole OS your bank password.

**Notifications**
1. `npx web-push generate-vapid-keys` → set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT=mailto:<your email>`.
2. On iPhone, open Nicole OS **from the Home Screen icon**, then Settings → Notifications → Turn on.

**Scheduled sync**: set `CRON_SECRET` to a long random string. `vercel.json` already schedules the call.

### 5. iPhone

Open the address in Safari → Share → **Add to Home Screen**. Sign in with the email link once.

## Project layout

```
app/            pages (Home, Tasks, Money, Areas, AI, Settings, Login) and API routes
components/     capture sheet, review, item list and editor, navigation
lib/ai/         Claude extraction, rules fallback, date parser, schemas, prompt, assistant
lib/integrations/  Google OAuth + Gmail/Calendar, Open Banking adapter, email pipeline, sync, MOCK data
lib/store/      Store interface + Supabase and local (dev) implementations
lib/dedupe.ts   duplicate detection
lib/views.ts    dashboard grouping
supabase/       SQL migrations (run 0001 → 0004 in order)
tests/          unit tests
```
