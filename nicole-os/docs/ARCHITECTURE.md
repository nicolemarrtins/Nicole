# Nicole OS — Architecture

> One place that remembers my life for me.

This document is the design that the code follows. It covers architecture, the
database schema, data flow, integrations, security, components, and phases.
Where something is not built yet it says so.

---

## 1. Architecture

```
 iPhone (PWA, standalone)                      Vercel
┌──────────────────────────┐   HTTPS   ┌──────────────────────────────────┐
│ Next.js App Router UI    │ ───────▶  │ Route handlers  (/api/*)          │
│  • Home command center   │           │  • capture  → AI pipeline         │
│  • Quick Capture (+)     │           │  • items / projects / memories    │
│  • Voice (Web Speech)    │           │                                   │
│  • Offline capture queue │           │ lib/ai     Claude ▸ validate (zod)│
│  • Service worker        │           │            └ rule-based fallback  │
└──────────────────────────┘           │ lib/dedupe duplicate detection    │
                                       │ lib/store  Repository interface   │
                                       └───────┬───────────────┬───────────┘
                                               │               │
                                    Supabase (prod)     Local JSON file (dev only)
                                    Postgres + Auth     clearly labelled DEV MODE
                                    Row-level security
```

**Why this shape**

* **Next.js + TypeScript + Tailwind** — one codebase for UI and API, deploys to
  Vercel with no extra infrastructure.
* **Supabase** — Postgres, magic-link auth (no passwords stored by us) and
  row-level security, so even a bug in the API cannot read another user's rows.
* **Repository interface (`lib/store`)** — every page and route talks to a
  `Store`, never to Supabase directly. Two implementations:
  * `SupabaseStore` — production. Used whenever `NEXT_PUBLIC_SUPABASE_URL` and
    `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set.
  * `LocalStore` — a JSON file in `.data/` for local development and testing
    without credentials. The UI shows a **DEV MODE** badge while it is in use.
    It is refused in production builds unless explicitly allowed.
* **AI is a layer, not the database.** Claude interprets text; Nicole OS stores
  the result in its own database. If Claude is unavailable, the rule-based
  parser still structures captures, and every saved item is readable without AI.

### One change from the suggested stack

None of substance. Two notes:

* Next.js 16 renamed `middleware.ts` to `proxy.ts`; the auth session refresh
  lives there.
* No ORM. The schema is small and lives in SQL migrations; an ORM would add a
  second source of truth for one maintainer.

---

## 2. Database schema

Full SQL: `supabase/migrations/0001_init.sql`, `0002_money_recurrence.sql`, `0003_integrations.sql`, `0004_claude_sync.sql` (run in order). Every table has `user_id`
referencing `auth.users`, and RLS policies restrict all access to
`user_id = auth.uid()`.

| Table | Purpose | Phase |
|---|---|---|
| `areas` | The eight life areas (home, money, admin, work, pets, personal, self, projects). Seeded per user. | 1 |
| `projects` | Personal or work projects, each in one area. | 1 |
| `captures` | Every raw thing Nicole dumps in — text, voice transcript, later email/sync. **Saved before AI runs** so nothing is lost. Holds the AI extraction JSON and status. | 1 |
| `items` | Everything actionable: tasks, deadlines, renewals, purchases, follow-ups, commitments, waiting-for, payments (with `amount` and `currency`), milestones, risks, decisions. One table with a `kind`, so the dashboard and "what am I forgetting" query one place. | 1 |
| `memories` | **Fact memory** — things to know, not do ("Mortgage fixed rate ends May 2027"). Optional link to the item that acts on it. | 1 |
| `events` | Calendar events (time-bound, not a to-do). | 3 |
| `transactions` | Bank transactions from an Open Banking provider. | 3 |
| `integrations` | Connection state per provider (gmail, google_calendar, open_banking): status, mode (live/mock), account, last sync, last error. | 3 |
| `integration_secrets` | Encrypted OAuth tokens. RLS on with **no policies**: unreachable from the browser, server-only via the service role. | 3 |
| `push_subscriptions` | Web Push endpoints per device, with the device's timezone. | 3 |
| `email_items` | Proposed actions detected in Gmail, awaiting accept/reject. | 3 |
| `imports` | Claude Project Sync imports: raw text, parsed preview, outcome. | 4 |
| `notifications` | Scheduled / sent reminders with an importance score. | 2–3 |

### Why one `items` table instead of `tasks`, `waiting_for`, `commitments`…

The brief lists many kinds of obligation. They share 90% of their fields (title,
area, project, due date, status, source, confidence) and they must all appear
together in Today, Needs Attention and "What am I forgetting?". Separate tables
would mean unions everywhere and duplicates across tables. Kind-specific detail
lives in columns that are null for other kinds (`waiting_on`, `requested_on`,
`follow_up_on`, `promised_to`, `amount`, `currency`).

Phase 1 planned a separate 1:1 `payments` table. Phase 2 dropped it (migration
`0002`): an amount and currency on the item itself was all that was needed, and
one table keeps "what do I pay this week?" a single query.

Facts are the exception: they are **not** obligations, so they live in
`memories`. This enforces the rule "never confuse fact memory and action memory".

### `items` columns

```
id, user_id, kind, title, notes, area_id, project_id,
due_date, due_time, priority (low|medium|high|critical), status,
recurrence (daily|weekly|biweekly|monthly|quarterly|yearly, nullable),
amount numeric(12,2), currency char(3),
waiting_on, requested_on, follow_up_on, promised_to,
source_type, source_ref, source_text, capture_id, confidence,
created_at, updated_at, completed_at
```

* `kind`: task · deadline · payment · renewal · appointment · purchase ·
  follow_up · commitment · waiting · milestone · risk · decision
* `status`: inbox · planned · next · in_progress · waiting · completed · cancelled
* `source_type`: manual · voice · gmail · calendar · bank · claude_sync ·
  document · ai_inferred

### Relationships

```
auth.users 1─* areas 1─* projects
           1─* captures 1─* items  (capture_id: where an item came from)
           1─* items *─1 areas, *─1 projects
           1─* memories *─1 areas, *─1 items (related_item_id)
           items 1─* items (source_ref "recurrence:<id>": the next occurrence)
```

---

## 3. Data flow — capture

```
CAPTURE ─▶ UNDERSTAND ─▶ STRUCTURE ─▶ CONFIRM ─▶ REMIND
```

1. **Capture.** Nicole types or speaks into the + sheet. Voice is transcribed by
   the browser (Web Speech API) into the text box; transcription and AI
   processing are separate steps, so she sees and can fix the text first.
2. `POST /api/capture` **writes the raw text to `captures` first** (status
   `pending`). If anything after this fails, the capture stays visible in the
   Inbox as "needs review" — never silently lost. If the phone is offline, the
   text is queued in `localStorage` and sent when the connection returns.
3. **Understand.** `lib/ai/extract.ts` sends the text, today's date, Nicole's
   projects and open items to Claude (structured output, Zod schema). Without
   an API key, or if Claude fails, `lib/ai/heuristic.ts` does the same job with
   rules (dates, areas, kinds). The response says which engine was used.
4. **Validate.** The JSON is re-validated with Zod; areas and projects are
   matched against real rows; dates are checked to be real dates.
5. **Duplicate check.** `lib/dedupe.ts` compares each proposed item with open
   items (token similarity + date proximity). A likely duplicate is shown as
   "Looks like *X* you already have — update it?" rather than created again.
6. **Confirm.** The sheet shows the structured result in plain language
   ("Task · Admin · Tomorrow"). One tap saves. Questions only appear when
   something genuinely matters (e.g. "Which insurance?" or an ambiguous date).
   Every field is editable but none is required.
7. **Save.** `POST /api/capture/:id/confirm` creates items/memories (or merges
   into the duplicate), sets `source_type`, `source_text`, `capture_id`, and
   marks the capture `processed`.
8. **Remind.** The dashboard, daily briefing, evening check-in, weekly reset and
   "What am I forgetting?" surface items by an importance score
   (`lib/intelligence.ts`). Push notifications arrive in Phase 3 and will use the
   same score, interrupting only above `INTERRUPT_THRESHOLD`.

---

## 4. Integration architecture

`lib/integrations/` holds one module per concern:

| Module | Role |
|---|---|
| `google.ts` | OAuth 2.0 code flow with PKCE, refresh, revoke; Gmail and Calendar read-only calls (plain `fetch`) |
| `bank/` | `BankProvider` interface + TrueLayer adapter (Data API, scopes `accounts transactions offline_access`) |
| `email.ts` | Gmail → proposals: rules gate → extraction (Claude in "email mode", or rules + retitling) → capture |
| `sync.ts` | Sync per provider, sample data, disconnect. Every failure is stored on the connection and shown |
| `crypto.ts` | AES-256-GCM for tokens at rest (`TOKEN_ENCRYPTION_KEY`) |
| `oauth.ts` | State + PKCE verifier in a short-lived httpOnly cookie, single use |
| `mock.ts` | Sample emails, events, transactions — `is_mock`, labelled, removable |

How each source flows:

* **Gmail** (`gmail.readonly`, separate grant) → recent mail outside Promotions/Social/Forums →
  `looksActionable` rules gate (so most mail never reaches the AI) → extraction → a **capture** with
  `source_type = gmail` and a proposal → the existing review inbox, where Nicole accepts (same confirm +
  dedupe path as any capture) or ignores. `email_items` records every email looked at, so nothing is
  processed twice; non-actionable mail keeps metadata only. The email body is treated as untrusted data in
  the prompt.
* **Google Calendar** (`calendar.readonly`, separate grant) → `events`, a two-month window, replaced on each
  sync. Events are shown beside tasks and never become tasks.
* **Open Banking** (TrueLayer) → `transactions`. `lib/bank.ts` derives two kinds of suggestion:
  *looks paid* (same amount, near the due date, merchant matches) and *repeating charge* (steady cadence and
  amount, not tracked). Both wait for Nicole's tap; "mark paid" uses the same completion path as the task
  list, so a repeating payment spawns its next occurrence.
* **Web Push** → `push_subscriptions`; `lib/reminders.ts` decides what to send (quiet hours, one digest,
  urgent items above the importance threshold, evening check-in), `notifications` records each dedupe key
  so nothing is sent twice.
* **Scheduled run** → `/api/cron/sync` (Bearer `CRON_SECRET`): for each user with a connection or a device,
  sync, then send due reminders. It uses the service-role client, so `SupabaseStore` filters every query by
  `user_id` explicitly instead of relying on RLS alone.
* **SMS / iMessage** — not available to web apps or normal iOS apps. Not simulated.
* **Work** — no connection to corporate Microsoft 365. Work arrives through manual capture, pasted notes and
  **Claude Project Sync** (below).

### Claude Project Sync (Phase 4)

`lib/sync/` — pure modules, no network, no AI:

| Module | Role |
|---|---|
| `format.ts` | The import format: section headings and synonyms, and the reusable `SYNC_PROMPT` (the brief's wording plus the exact template) |
| `parse.ts` | `parseSync(text, today)`: headings with or without `#`, bold or a colon; `*`/`-`/`•`/numbered bullets; `[x]` = done; fields after `—`, `-` or `\|` (date, "to Sofia", "every month", "follow up: 5 Jan"); several `PROJECT:` blocks. A date already passed this year stays this year; vague ones ("February", "Q1") are kept as text in the notes, never turned into a day. Anything unplaceable goes to `unparsed` with a reason |
| `plan.ts` | `planSync(parsed, data)`: per line `create` / `update` (fills gaps, moves a date, files into the project) / `complete` / `unchanged` / `skip`, using `findDuplicate` — first within the project by title, then across open items by title + date, and only between compatible kinds (a risk never matches a milestone). Open items from earlier syncs not mentioned now appear as "not in this sync", unticked |
| `apply.ts` | `previewSync` saves the paste verbatim (`imports`, status `preview`) before anything else; `applySync` **re-plans against current data**, so a second paste or a double tap creates nothing, then writes only the kept rows. Completions use `updateItemWithEffects` (repeats spawn their next occurrence) |
| `detect.ts` | Lets quick capture hand a pasted sync to `/sync` instead of free-text extraction |

Imported records carry `source_type = claude_sync`, `source_ref = sync:<import id>`, `source_text` = project + original line, and `confidence`. CONTEXT lines become memories; STATUS becomes a dated project note; DEPENDENCIES are stored as risks marked "Dependency". Priority from Claude is ignored; importance is computed as for everything else. API: `POST /api/sync` (preview) and `POST /api/sync/[id]` with `apply` + kept keys, or `discard`. The briefing counts syncs applied since yesterday ("2 imported project updates"); *What am I forgetting?* cites "Source: Claude Sync", asks about recent sync risks, and flags projects whose last sync is over two weeks old with items still open.

Connection states shown in Settings: *Not configured* (names the missing server settings), *Not connected*,
*Connected* (account, last sync), *Needs attention* (the stored error, with Reconnect), and
*MOCK · sample data*.

---

## 5. Security model

* **Auth:** Supabase magic link (email OTP). No passwords stored by Nicole OS.
  `proxy.ts` refreshes the session cookie and redirects signed-out visitors to
  `/login`.
* **Authorisation:** Postgres row-level security on every table
  (`user_id = auth.uid()`). The server uses the user's session, not a service
  key, for normal requests — so RLS applies to the API too.
* **Secrets:** `ANTHROPIC_API_KEY`, OAuth client secrets, `SUPABASE_SERVICE_ROLE_KEY`,
  `VAPID_PRIVATE_KEY` and `CRON_SECRET` are server environment variables only (never
  `NEXT_PUBLIC_*`). OAuth tokens are encrypted with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`)
  and stored in `integration_secrets`, which has RLS enabled and no policies, so the
  browser's roles cannot read or write it at all. (Migration 0001's column-level revoke
  was ineffective while table-level SELECT was granted; 0003 replaces it.)
* **Service role:** used only for that token table and the scheduled run. Every
  `SupabaseStore` query filters by `user_id` explicitly, so it stays scoped to one user
  even when RLS is bypassed.
* **OAuth:** authorization code with PKCE (Google), random single-use `state` in an
  httpOnly cookie (CSRF), least-privilege read-only scopes, separate grants per product,
  revoke on disconnect. Bank access is consent-based through a regulated provider; no
  bank credentials ever reach Nicole OS or Claude, and the consent can't move money.
* **Email content** is sent to Claude only when it passes the actionable-email gate,
  trimmed to 4,000 characters, and framed as untrusted data the model must not follow.
* **AI boundary:** only the text needed for the task is sent to Claude. No
  credentials, account numbers or tokens are ever put in prompts. AI output is
  untrusted input: validated with Zod and matched against real rows before
  anything is written.
* **Dev store:** `LocalStore` has no auth and is for a single developer machine.
  It refuses to run when `NODE_ENV=production` unless
  `NICOLE_ALLOW_LOCAL_STORE=1` is set deliberately.
* **Honesty:** integrations that are not connected say so. Sync status is never
  shown as succeeded when it did not.

---

### Accessibility and resilience (Phase 5)

* **Palette:** accent colours used for text have darker "deep" variants (`rose-deep`, `sage-deep`, `lavender-deep`, `gold-deep`), at least 4.5:1 on every background in the palette; the lighter tones are kept for decoration. No faded text colours.
* **Keyboard and screen readers:** a global `:focus-visible` ring, a skip link to `#content`, and `useDialog` for every sheet (Escape closes, Tab stays inside, focus goes back to what opened it — even the + button, which is hidden while the sheet is open). Toasts and the offline banner are `aria-live`.
* **Checked with** axe-core in Playwright on every route (empty and with data) and inside the capture, review, edit and sync-review sheets: 0 violations.
* **States:** `app/loading.tsx` (skeleton), `app/error.tsx` (retry, data is safe), `app/global-error.tsx`, `app/not-found.tsx`, a first-run card, and an offline banner showing how many captures are queued on the device.
* **Install:** `InstallHint`: two steps on iPhone Safari (no install API there), a button where `beforeinstallprompt` exists, hidden once running standalone.
* **Motion:** short rise/fade/sheet/pop animations, all switched off (with transitions) under `prefers-reduced-motion`.

## 6. Component structure

```
app/
  layout.tsx            shell: fonts, manifest, bottom nav, capture FAB
  page.tsx              Home — command center
  tasks/page.tsx        Tasks — Today / Upcoming / Waiting / Inbox / Done
  money/page.tsx        Money Radar — next 7 days, monthly commitments, large payments, recurring
  areas/page.tsx        Areas grid;  areas/[slug]/page.tsx
  projects/[id]/page.tsx
  ai/page.tsx           Ask Nicole OS (assistant with sources), capture inbox, memories
  forgetting/page.tsx   What am I forgetting? (CONFIRMED / POSSIBLE / INFERRED)
  briefing/page.tsx     Daily briefing
  checkin/page.tsx      Evening check-in (never completes anything without a tap)
  week/page.tsx         Weekly reset
  settings/page.tsx     Mode, AI engine, integrations status
  login/page.tsx
  api/capture/…         capture + confirm
  api/items/…           update / complete / delete
  api/projects, api/memories
  api/ask               assistant: Claude with cited ids, or rules
components/
  CaptureSheet.tsx      + button, text/voice, proposal review
  ItemRow.tsx           tappable row with complete circle
  ItemSheet.tsx         edit an item
  Section.tsx, BottomNav.tsx, EmptyState.tsx …
lib/
  types.ts              domain types (shared client/server)
  dates.ts              date helpers in Nicole's timezone
  store/                Store interface, SupabaseStore, LocalStore, getStore()
  ai/                   schema.ts, extract.ts (Claude), heuristic.ts, prompt.ts
  dedupe.ts             duplicate detection
  views.ts              dashboard grouping (overdue, today, upcoming…)
  intelligence.ts       importance, what-am-I-forgetting, briefing, weekly reset, money radar
  recurrence.ts         next occurrence of a repeating item
  ai/assistant.ts       answers with sources (Claude, or rules)
  ai/money.ts           amount and recurrence parsing
supabase/migrations/    SQL schema + RLS
```

---

## 7. Implementation phases

| Phase | Scope | State |
|---|---|---|
| 1 Foundation | Auth, schema, areas, items, projects, memories, quick capture (text + voice), AI classification with fallback, dedupe on capture, dashboard, mobile UI, PWA shell, offline capture queue | **Built** |
| 2 Personal intelligence | Amounts + Money Radar, recurrence (completing spawns the next one, Undo removes it), waiting-for follow-ups, what-am-I-forgetting, daily briefing, evening check-in, weekly reset, assistant with sources | **Built** |
| 3 Integrations | Gmail, Google Calendar, notifications (Web Push on iOS 16.4+ installed PWAs), Open Banking adapter (TrueLayer), scheduled sync, sample data | **Built** (TrueLayer untested against the live service) |
| 4 Claude Sync | Import format + reusable prompt, deterministic parser, import preview (add all / review / discard), dedupe and updates, done/stale handling, source tracking, briefing + forgetting integration | **Built** |
| 5 Polish | Loading skeletons, error screens, first-run guide, install guide, offline banner, completion animation, accessible palette (WCAG AA), focus management, 44 px targets, reduced motion, wide-screen layout | **Built** |
