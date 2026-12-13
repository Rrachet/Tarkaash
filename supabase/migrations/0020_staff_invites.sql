-- 0020: staff invites. An invited address gets its role only once Supabase has confirmed that the person
-- controls the inbox (email_confirmed_at is set), so nobody can claim an invite by signing up with the
-- address. Accepting an invite can also make earlier admins view-only, for a clean handover.
-- Also: people can no longer change the email stored on their own profile (it must match the
-- confirmed sign-in email, because notifications are sent to it).

create table if not exists public.staff_invites (
  email text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  role public.app_role not null default 'admin' check (role in ('admin', 'finance')),
  read_only boolean not null default false,
  demote_emails text[] not null default '{}',
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_user uuid references auth.users (id) on delete set null
);
alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon, authenticated;

create or replace function public.apply_staff_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.staff_invites;
begin
  if new.email_confirmed_at is null or new.email is null then return new; end if;
  select * into inv from public.staff_invites
   where email = lower(new.email) and accepted_at is null and expires_at > now()
   for update;
  if not found then return new; end if;

  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  update public.profiles
     set role = inv.role, read_only = inv.read_only, blocked_at = null, blocked_reason = null
   where id = new.id;
  if cardinality(inv.demote_emails) > 0 then
    update public.profiles set read_only = true
     where lower(email) = any (inv.demote_emails) and id <> new.id and role in ('admin', 'finance');
  end if;
  update public.staff_invites set accepted_at = now(), accepted_user = new.id where email = inv.email;
  begin
    insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values (new.id, 'staff.invite_accepted', 'profile', new.id::text,
            jsonb_build_object('email', inv.email, 'role', inv.role, 'demoted', inv.demote_emails));
  exception when others then null;   -- the audit entry must never block sign-in
  end;
  return new;
end $$;
revoke execute on function public.apply_staff_invite() from public, anon, authenticated;

drop trigger if exists on_auth_user_staff_invite on auth.users;
create trigger on_auth_user_staff_invite after insert or update of email_confirmed_at on auth.users
  for each row execute function public.apply_staff_invite();

-- Profile email mirrors the confirmed sign-in email; only admins (or the server) may change it.
create or replace function public.guard_profiles() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.id := old.id;
    new.email := old.email;
    new.read_only := old.read_only;
    new.blocked_at := old.blocked_at;
    new.blocked_reason := old.blocked_reason;
  end if;
  return new;
end $$;

-- Hand full control to contact@tarkkash.com; the current owner account becomes view-only on acceptance.
insert into public.staff_invites (email, role, demote_emails)
values ('contact@tarkkash.com', 'admin', array['amarnathmishra5200@gmail.com'])
on conflict (email) do update set role = excluded.role, demote_emails = excluded.demote_emails,
  invited_at = now(), expires_at = now() + interval '7 days', accepted_at = null, accepted_user = null;
