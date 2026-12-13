-- 0022: security hardening from the pre-launch review.
-- 1. View-only staff could edit payments directly through the API (policy used is_staff, not is_staff_writer).
-- 2. Vendors could edit their own approval and deadline timestamps.
-- 3. Vendors could flag their own services as demo data; customers could flag themselves as demo
--    (demo accounts have their notifications redirected) or change the email we notify.
-- 4. Trigger-only functions were callable through the API (harmless, but they should not be exposed).

-- 1
drop policy if exists payments_staff_update on public.payments;
create policy payments_staff_update on public.payments for update to authenticated
  using ((select public.is_staff_writer())) with check ((select public.is_staff_writer()));

-- 2
create or replace function public.guard_vendors() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.status := old.status;
    new.verification := old.verification;
    new.verification_checks := old.verification_checks;
    new.verified_at := old.verified_at;
    new.is_demo := old.is_demo;
    new.owner_user_id := old.owner_user_id;
    new.slug := old.slug;
    new.removed_at := old.removed_at;
    new.removed_reason := old.removed_reason;
    new.submitted_at := old.submitted_at;
    new.approval_due_at := old.approval_due_at;
    new.approved_at := old.approved_at;
    new.sla_reminded_at := old.sla_reminded_at;
    new.sla_overdue_at := old.sla_overdue_at;
  end if;
  return new;
end $$;

-- 3
create or replace function public.guard_demo_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.is_demo := coalesce((select v.is_demo from public.vendors v where v.id = new.vendor_id), false);
  else
    new.is_demo := old.is_demo;
  end if;
  return new;
end $$;
drop trigger if exists services_demo_guard on public.services;
create trigger services_demo_guard before insert or update on public.services
  for each row execute function public.guard_demo_flag();

create or replace function public.guard_customers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.id := old.id;
    new.user_id := old.user_id;
    new.email := old.email;
    new.is_demo := old.is_demo;
    new.consent_at := old.consent_at;
  end if;
  return new;
end $$;
drop trigger if exists customers_guard on public.customers;
create trigger customers_guard before update on public.customers
  for each row execute function public.guard_customers();

-- 4
revoke execute on function public.post_alerts() from public, anon, authenticated;
revoke execute on function public.post_lifecycle() from public, anon, authenticated;
revoke execute on function public.guard_moderation() from public, anon, authenticated;
revoke execute on function public.guard_demo_flag() from public, anon, authenticated;
revoke execute on function public.guard_customers() from public, anon, authenticated;

create index if not exists staff_invites_accepted_user_idx on public.staff_invites (accepted_user);
