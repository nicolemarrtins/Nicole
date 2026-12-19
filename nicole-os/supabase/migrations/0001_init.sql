-- Nicole OS — initial schema
-- Every table is owned by a user and protected by row-level security.

create extension if not exists "pgcrypto";

-- ───────────────────────── enums ─────────────────────────
create type item_kind as enum (
  'task','deadline','payment','renewal','appointment','purchase',
  'follow_up','commitment','waiting','milestone','risk','decision'
);
create type item_status as enum (
  'inbox','planned','next','in_progress','waiting','completed','cancelled'
);
create type item_priority as enum ('low','medium','high','critical');
create type source_type as enum (
  'manual','voice','gmail','calendar','bank','claude_sync','document','ai_inferred'
);
create type capture_status as enum ('pending','proposed','processed','failed','discarded');

-- ───────────────────────── helpers ─────────────────────────
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────────────────── areas ─────────────────────────
create table areas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  slug        text not null,
  name        text not null,
  emoji       text not null,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (user_id, slug)
);

-- ───────────────────────── projects ─────────────────────────
create table projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  area_id     uuid references areas(id) on delete set null,
  name        text not null,
  description text,
  status      text not null default 'active' check (status in ('active','paused','done','archived')),
  target_date date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index projects_user_idx on projects(user_id);
create trigger projects_updated before update on projects for each row execute function set_updated_at();

-- ───────────────────────── captures (raw inbox) ─────────────────────────
-- Raw text is written BEFORE any AI processing so nothing is ever lost.
create table captures (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  raw_text     text not null,
  source_type  source_type not null default 'manual',
  source_ref   text,
  status       capture_status not null default 'pending',
  engine       text,                -- 'claude' | 'rules'
  extraction   jsonb,               -- validated AI proposal
  error        text,
  created_at   timestamptz not null default now(),
  processed_at timestamptz
);
create index captures_user_status_idx on captures(user_id, status, created_at desc);

-- ───────────────────────── items (action memory) ─────────────────────────
create table items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  kind         item_kind not null default 'task',
  title        text not null check (length(title) between 1 and 500),
  notes        text,
  area_id      uuid references areas(id) on delete set null,
  project_id   uuid references projects(id) on delete set null,
  due_date     date,
  due_time     time,
  priority     item_priority not null default 'medium',
  status       item_status not null default 'planned',
  recurrence   text,                -- RRULE, interpreted in Phase 2
  waiting_on   text,                -- person/company (kind = waiting)
  requested_on date,
  follow_up_on date,
  promised_to  text,                -- person (kind = commitment)
  source_type  source_type not null default 'manual',
  source_ref   text,
  source_text  text,
  capture_id   uuid references captures(id) on delete set null,
  confidence   real check (confidence between 0 and 1),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index items_user_status_due_idx on items(user_id, status, due_date);
create index items_project_idx on items(project_id);
create trigger items_updated before update on items for each row execute function set_updated_at();

-- ───────────────────────── memories (fact memory) ─────────────────────────
create table memories (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  content         text not null,
  area_id         uuid references areas(id) on delete set null,
  project_id      uuid references projects(id) on delete set null,
  related_item_id uuid references items(id) on delete set null,
  relevant_on     date,             -- date the fact refers to, if any
  source_type     source_type not null default 'manual',
  source_text     text,
  capture_id      uuid references captures(id) on delete set null,
  confidence      real,
  created_at      timestamptz not null default now()
);
create index memories_user_idx on memories(user_id, created_at desc);

-- ───────────────────────── Phase 2: payments ─────────────────────────
create table payments (
  item_id      uuid primary key references items(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  amount       numeric(12,2),
  currency     char(3) not null default 'EUR',
  account      text,
  category     text,
  is_income    boolean not null default false,
  confirmation text,
  paid_at      timestamptz
);

-- ───────────────────────── Phase 3: events, integrations, email, bank ─────────
create table events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz,
  all_day     boolean not null default false,
  location    text,
  area_id     uuid references areas(id) on delete set null,
  source_type source_type not null default 'calendar',
  source_ref  text,
  created_at  timestamptz not null default now(),
  unique (user_id, source_type, source_ref)
);

create table integrations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  provider        text not null check (provider in ('gmail','google_calendar','open_banking')),
  status          text not null default 'not_connected'
                  check (status in ('connected','needs_attention','not_connected')),
  scopes          text[],
  token_encrypted text,             -- AES-GCM with TOKEN_ENCRYPTION_KEY; never sent to client
  last_synced_at  timestamptz,
  last_error      text,
  created_at      timestamptz not null default now(),
  unique (user_id, provider)
);

create table email_items (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  gmail_id        text not null,
  subject         text,
  sender          text,
  received_at     timestamptz,
  proposal        jsonb,
  confidence      real,
  decision        text not null default 'pending' check (decision in ('pending','accepted','ignored')),
  item_id         uuid references items(id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (user_id, gmail_id)
);

create table transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  provider_ref  text not null,
  account       text,
  booked_on     date not null,
  amount        numeric(12,2) not null,
  currency      char(3) not null,
  merchant      text,
  category      text,
  is_recurring  boolean,
  created_at    timestamptz not null default now(),
  unique (user_id, provider_ref)
);

-- ───────────────────────── Phase 4: Claude Sync imports ─────────────────────
create table imports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  project_id  uuid references projects(id) on delete set null,
  raw_text    text not null,
  preview     jsonb,
  status      text not null default 'preview' check (status in ('preview','applied','discarded')),
  created_at  timestamptz not null default now()
);

-- ───────────────────────── Phase 2–3: notifications ─────────────────────────
create table notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  item_id     uuid references items(id) on delete cascade,
  importance  real not null,
  send_at     timestamptz not null,
  sent_at     timestamptz,
  channel     text not null default 'push',
  created_at  timestamptz not null default now()
);

-- ───────────────────────── row-level security ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array['areas','projects','captures','items','memories','payments',
                           'events','integrations','email_items','transactions','imports','notifications']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy %I on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t || '_owner', t);
  end loop;
end $$;

-- Integration tokens must never be readable from the browser, even by the owner.
revoke select (token_encrypted) on integrations from anon, authenticated;

-- ───────────────────────── seed areas for new users ─────────────────────────
create or replace function seed_areas_for_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into areas (user_id, slug, name, emoji, sort_order) values
    (new.id, 'home',     'Home',     '🏠', 1),
    (new.id, 'money',    'Money',    '💰', 2),
    (new.id, 'admin',    'Admin',    '🧾', 3),
    (new.id, 'work',     'Work',     '💼', 4),
    (new.id, 'pets',     'Pets',     '🐶', 5),
    (new.id, 'personal', 'Personal', '❤️', 6),
    (new.id, 'self',     'Self',     '✨', 7),
    (new.id, 'projects', 'Projects', '📚', 8);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function seed_areas_for_user();
