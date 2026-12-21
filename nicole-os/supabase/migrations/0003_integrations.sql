-- Nicole OS — Phase 3: integrations (Gmail, Google Calendar, Open Banking, Web Push).
-- Run after 0001_init.sql and 0002_money_recurrence.sql.

-- ───────────────────────── secrets: out of reach of the browser ─────────────────────────
-- 0001 tried `revoke select (token_encrypted)` on integrations. A column-level revoke does
-- nothing while the role still holds table-level SELECT (which Supabase grants), so that
-- line gave no protection. Tokens now live in their own table with RLS on and NO policies:
-- the anon and authenticated roles can't read or write it at all. Only the server, using
-- the service-role key, can. Tokens are also AES-256-GCM encrypted with TOKEN_ENCRYPTION_KEY,
-- which only the server knows.
create table integration_secrets (
  user_id         uuid not null references auth.users(id) on delete cascade,
  provider        text not null check (provider in ('gmail','google_calendar','open_banking')),
  token_encrypted text not null,
  updated_at      timestamptz not null default now(),
  primary key (user_id, provider)
);
alter table integration_secrets enable row level security;
revoke all on integration_secrets from anon, authenticated;

alter table integrations drop column if exists token_encrypted;
alter table integrations add column if not exists mode text not null default 'live' check (mode in ('live','mock'));
alter table integrations add column if not exists account_label text;
alter table integrations add column if not exists updated_at timestamptz not null default now();

-- ───────────────────────── calendar events ─────────────────────────
alter table events add column if not exists is_mock boolean not null default false;
alter table events add column if not exists html_link text;
create index if not exists events_user_start_idx on events (user_id, starts_at);

-- ───────────────────────── Gmail: one row per email looked at ─────────────────────────
-- 'skipped' = read, nothing actionable found; only metadata is kept, never the body.
alter table email_items drop constraint if exists email_items_decision_check;
alter table email_items add constraint email_items_decision_check
  check (decision in ('pending','accepted','ignored','skipped'));
alter table email_items add column if not exists capture_id uuid references captures(id) on delete set null;
alter table email_items add column if not exists is_mock boolean not null default false;

-- ───────────────────────── bank transactions ─────────────────────────
alter table transactions add column if not exists is_mock boolean not null default false;
alter table transactions add column if not exists matched_item_id uuid references items(id) on delete set null;
alter table transactions add column if not exists match_state text check (match_state in ('suggested','confirmed','dismissed'));
alter table transactions add column if not exists recurring_dismissed boolean not null default false;
create index if not exists transactions_user_booked_idx on transactions (user_id, booked_on desc);

-- ───────────────────────── Web Push ─────────────────────────
create table push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  endpoint    text not null,
  p256dh      text not null,
  auth        text not null,
  timezone    text,
  created_at  timestamptz not null default now(),
  unique (user_id, endpoint)
);
alter table push_subscriptions enable row level security;
create policy push_subscriptions_owner on push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- A sent reminder is recorded once per dedupe_key, so the same thing never nags twice.
alter table notifications add column if not exists dedupe_key text;
alter table notifications add column if not exists title text;
alter table notifications add column if not exists body text;
alter table notifications alter column send_at set default now();
create unique index if not exists notifications_user_key_idx on notifications (user_id, dedupe_key);
