# Nicole OS

> One place that remembers my life for me.

A mobile-first personal operating system: dump a thought in plain language, and Nicole OS
works out what it is (task, payment, renewal, promise, waiting-for, or a fact to remember),
files it in the right area of life, checks it isn't a duplicate, and shows it at the right time.

Design and decisions: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## What works now (Phases 1–2)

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
| **Areas & projects** | Home, Money, Admin, Work, Pets, Personal, Self, Projects. Each has open items, projects and memories. Projects show actions, waiting-fors, milestones, risks and decisions. |
| **PWA** | Installable on iPhone (Share → Add to Home Screen), runs full screen, respects safe areas, has an offline page. |
| **Auth & security** | Supabase magic link (no passwords). Row-level security on every table. API keys are server-only. |

## Mocked, not connected, or later

* **DEV MODE.** Without Supabase settings the app keeps its data in a local JSON file with no sign-in, and
  shows a **DEV MODE** badge. This is for trying the app out, not for real personal data.
* **Gmail, Google Calendar, Open Banking, notifications:** not connected (Phase 3). Settings says so.
  The database tables and integration design are ready.
* **Claude Project Sync:** Phase 4.
* **Reminders** appear in the app (Home, briefing, check-in). Push notifications to the phone are Phase 3.
* **Money** comes only from what you capture; bank balances and transactions need Open Banking (Phase 3).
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
   Then run `supabase/migrations/0002_money_recurrence.sql` the same way (amounts and repeating items).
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

### 4. iPhone

Open the address in Safari → Share → **Add to Home Screen**. Sign in with the email link once.

## Project layout

```
app/            pages (Home, Tasks, Money, Areas, AI, Settings, Login) and API routes
components/     capture sheet, review, item list and editor, navigation
lib/ai/         Claude extraction, rules fallback, date parser, schemas, prompt
lib/store/      Store interface + Supabase and local (dev) implementations
lib/dedupe.ts   duplicate detection
lib/views.ts    dashboard grouping
supabase/       SQL migrations (run 0001, then 0002)
tests/          unit tests
```
