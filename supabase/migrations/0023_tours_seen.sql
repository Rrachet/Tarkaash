-- 0023: remember which first-run guided tours each person has finished or skipped.
-- Users update their own row (existing profiles_update policy); guard_profiles still locks role, email and blocking.
alter table public.profiles
  add column if not exists tours_seen text[] not null default '{}';

alter table public.profiles
  drop constraint if exists profiles_tours_seen_size;
alter table public.profiles
  add constraint profiles_tours_seen_size check (cardinality(tours_seen) <= 20);
