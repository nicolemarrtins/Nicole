-- Nicole OS — Phase 4: Claude Project Sync. Run after 0003.
-- `imports` (from 0001) keeps every pasted sync verbatim, so nothing pasted is ever lost.
alter table imports add column if not exists fingerprint text;
alter table imports add column if not exists applied_at timestamptz;
alter table imports add column if not exists result jsonb;
create index if not exists imports_user_fingerprint_idx on imports (user_id, fingerprint);
create index if not exists imports_user_created_idx on imports (user_id, created_at desc);
