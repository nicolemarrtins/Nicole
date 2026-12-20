-- Phase 2: amounts and recurrence live on items.
-- The 1:1 payments table from 0001 was never used; folding its essentials into
-- items keeps one place to query for "what do I owe and when" (simpler to maintain).

alter table items
  add column amount   numeric(12,2),
  add column currency char(3);

alter table items
  add constraint items_recurrence_check
  check (recurrence is null or recurrence in ('daily','weekly','biweekly','monthly','quarterly','yearly'));

create index items_source_ref_idx on items(user_id, source_ref);

drop table if exists payments;
