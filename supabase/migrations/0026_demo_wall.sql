-- 0026 Demo wall: the live site (www.tarkkash.com) and the demo site share one database.
-- Sample rows are tagged is_demo = true. This migration makes the split hold at the database level:
--   * demo accounts (profiles.is_demo) can read demo rows only, so a shared demo login never exposes real customers;
--   * real staff read real rows only, so admin lists, queues and metrics on the live site show real business only;
--   * everyone else (visitors, real customers, real vendors) is unchanged; the app filters public pages by site.
-- New rows are tagged demo when their vendor is a demo vendor, the signed-in user is a demo account,
-- or the request comes from the demo site (x-tarkkash-site: demo header). Additive only: no rows are deleted.

-- ---------- who is a demo account ----------
alter table public.profiles add column if not exists is_demo boolean not null default false;
update public.profiles p set is_demo = true
  from auth.users u where u.id = p.id and u.email ilike '%@example.com' and not p.is_demo;

create or replace function public.guard_profiles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.id := old.id;
    new.email := old.email;
    new.read_only := old.read_only;
    new.blocked_at := old.blocked_at;
    new.blocked_reason := old.blocked_reason;
  end if;
  if auth.uid() is not null then
    new.is_demo := old.is_demo; -- only changed by migrations / service role
  end if;
  return new;
end $$;

-- true = caller sees demo rows only; false = real staff, real rows only; null = no restriction.
create or replace function public.demo_scope()
returns boolean language sql stable security definer set search_path = public as $$
  select case when p.is_demo then true when p.role in ('admin', 'finance') then false end
    from public.profiles p where p.id = auth.uid()
$$;

-- Whether a row being created right now belongs to the demo.
create or replace function public.request_is_demo()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-tarkkash-site', '') = 'demo'
      or coalesce((select is_demo from public.profiles where id = auth.uid()), false)
$$;

revoke all on function public.demo_scope() from public;
revoke all on function public.request_is_demo() from public;
grant execute on function public.demo_scope() to anon, authenticated;
grant execute on function public.request_is_demo() to anon, authenticated;

-- ---------- tag new rows ----------
alter table public.notifications add column if not exists is_demo boolean not null default false;

create or replace function public._tag_demo_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare v boolean;
begin
  if new.is_demo then return new; end if;
  v := public.request_is_demo();
  if not v then
    case tg_table_name
      when 'enquiries' then
        v := coalesce((select is_demo from public.vendors where id = coalesce(new.vendor_id, new.requested_vendor_id)), false)
          or coalesce((select is_demo from public.customers where id = new.customer_id), false);
      when 'reviews', 'analytics_events' then
        v := coalesce((select is_demo from public.vendors where id = new.vendor_id), false);
      when 'notifications' then
        v := coalesce((select is_demo from public.vendors where id = new.vendor_id), false)
          or coalesce((select is_demo from public.profiles where id = new.user_id), false)
          or (new.link ~ '^/admin/enquiries/[0-9a-f-]{36}$'
              and coalesce((select is_demo from public.enquiries where id = substring(new.link from 18)::uuid), false))
          or (new.link ~ '^/admin/orders/[0-9a-f-]{36}$'
              and coalesce((select is_demo from public.orders where id = substring(new.link from 15)::uuid), false));
      else null;
    end case;
  end if;
  new.is_demo := coalesce(v, false);
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['enquiries', 'customers', 'support_tickets', 'reviews', 'analytics_events', 'notifications', 'vendors'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_demo_tag', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public._tag_demo_row()', t || '_demo_tag', t);
  end loop;
end $$;

-- Existing notifications: tag the ones that belong to demo vendors, users, enquiries or orders.
update public.notifications n set is_demo = true
 where not n.is_demo and (
       exists (select 1 from public.vendors v where v.id = n.vendor_id and v.is_demo)
    or exists (select 1 from public.profiles p where p.id = n.user_id and p.is_demo)
    or (n.link ~ '^/admin/enquiries/[0-9a-f-]{36}$' and exists (select 1 from public.enquiries e where e.id = substring(n.link from 18)::uuid and e.is_demo))
    or (n.link ~ '^/admin/orders/[0-9a-f-]{36}$' and exists (select 1 from public.orders o where o.id = substring(n.link from 15)::uuid and o.is_demo)));

-- ---------- the wall (restrictive policies: AND-ed with every existing read policy) ----------
do $$
declare t text;
begin
  foreach t in array array['customers', 'enquiries', 'orders', 'payments', 'platform_ledger', 'reviews', 'cost_entries',
                           'support_tickets', 'analytics_events', 'services', 'vendors', 'profiles', 'notifications'] loop
    execute format('drop policy if exists demo_wall on public.%I', t);
    execute format('create policy demo_wall on public.%I as restrictive for select using ((select public.demo_scope()) is null or is_demo = (select public.demo_scope()))', t);
  end loop;
end $$;

drop policy if exists demo_wall on public.vendor_members;
create policy demo_wall on public.vendor_members as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.vendors v where v.id = vendor_members.vendor_id and v.is_demo = (select public.demo_scope())));

drop policy if exists demo_wall on public.vendor_updates;
create policy demo_wall on public.vendor_updates as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.vendors v where v.id = vendor_updates.vendor_id and v.is_demo = (select public.demo_scope())));

drop policy if exists demo_wall on public.vendor_media;
create policy demo_wall on public.vendor_media as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.vendors v where v.id = vendor_media.vendor_id and v.is_demo = (select public.demo_scope())));

drop policy if exists demo_wall on public.enquiry_events;
create policy demo_wall on public.enquiry_events as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.enquiries e where e.id = enquiry_events.enquiry_id and e.is_demo = (select public.demo_scope())));

drop policy if exists demo_wall on public.order_status_history;
create policy demo_wall on public.order_status_history as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.orders o where o.id = order_status_history.order_id and o.is_demo = (select public.demo_scope())));

drop policy if exists demo_wall on public.follows;
create policy demo_wall on public.follows as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.vendors v where v.id = follows.vendor_id and v.is_demo = (select public.demo_scope())));

drop policy if exists demo_wall on public.likes;
create policy demo_wall on public.likes as restrictive for select using (
  (select public.demo_scope()) is null
  or exists (select 1 from public.vendors v where v.id = likes.vendor_id and v.is_demo = (select public.demo_scope())));

-- Demo accounts never see the audit trail or delivery log (both describe real activity).
drop policy if exists demo_wall on public.audit_log;
create policy demo_wall on public.audit_log as restrictive for select using ((select public.demo_scope()) is not true);
drop policy if exists demo_wall on public.notification_deliveries;
create policy demo_wall on public.notification_deliveries as restrictive for select using ((select public.demo_scope()) is not true);

-- Staff dashboards count all notifications (not only admin ones) for delivery health.
drop policy if exists notifications_staff_read on public.notifications;
create policy notifications_staff_read on public.notifications for select to authenticated using ((select public.is_staff()));

-- ---------- staff dashboards: run as the caller so the wall applies ----------
-- They only read, each starts with a staff check, and staff can read every table they use.
alter function public.admin_attention() security invoker;
alter function public.admin_metrics(date, date, uuid, text, uuid) security invoker;
alter function public.boost_queue(date, date) security invoker;
alter function public.commercial_summary(date, date) security invoker;

create or replace function public.admin_list_users(p_search text default null, p_role app_role default null, p_blocked boolean default null,
                                                   p_limit integer default 50, p_offset integer default 0)
returns table(id uuid, email text, full_name text, phone text, role app_role, read_only boolean, blocked_at timestamptz,
              blocked_reason text, created_at timestamptz, last_sign_in_at timestamptz, enquiries bigint, vendor_name text, total bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_demo boolean := coalesce(public.demo_scope(), false);
begin
  if not public.is_staff() then raise exception 'Not authorised' using errcode = '42501'; end if;
  return query
  select p.id, coalesce(u.email, p.email)::text, p.full_name, p.phone, p.role, p.read_only, p.blocked_at, p.blocked_reason,
         p.created_at, u.last_sign_in_at,
         (select count(*) from public.enquiries e where e.user_id = p.id),
         (select string_agg(v.name, ', ') from public.vendor_members m join public.vendors v on v.id = m.vendor_id where m.user_id = p.id),
         count(*) over ()
    from public.profiles p
    left join auth.users u on u.id = p.id
   where p.is_demo = v_demo
     and (p_role is null or p.role = p_role)
     and (p_blocked is null or (p.blocked_at is not null) = p_blocked)
     and (p_search is null or p_search = '' or
          coalesce(u.email, p.email, '') ilike '%' || p_search || '%' or coalesce(p.full_name, '') ilike '%' || p_search || '%'
          or coalesce(p.phone, '') ilike '%' || p_search || '%')
   order by p.created_at desc
   limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

create or replace function public.order_contact(p_order uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.orders; c public.customers;
begin
  select * into o from public.orders where id = p_order;
  if not found then raise exception 'Order not found'; end if;
  if public.demo_scope() is not null and o.is_demo is distinct from public.demo_scope() then
    raise exception 'Order not found';
  end if;
  if public.is_staff() then null;
  elsif public.is_vendor_member(o.vendor_id) then
    if o.status not in ('accepted', 'in_progress', 'completed', 'payment_recorded', 'submitted') then
      return jsonb_build_object('available', false, 'reason', 'Contact details are shared after you accept the enquiry.');
    end if;
  else
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select * into c from public.customers where id = o.customer_id;
  perform public.write_audit('contact.viewed', 'order', o.id::text, '{}'::jsonb);
  return jsonb_build_object('available', true, 'name', c.name, 'email', c.email, 'phone', c.phone);
end $$;

-- Vendor dashboards stay definer (vendors cannot read raw analytics), with a scope check on the vendor.
create or replace function public.demo_vendor_allowed(p_vendor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.demo_scope() is null
      or coalesce((select is_demo from public.vendors where id = p_vendor), false) = public.demo_scope()
$$;
revoke all on function public.demo_vendor_allowed(uuid) from public;
grant execute on function public.demo_vendor_allowed(uuid) to authenticated;

do $$
declare f regprocedure; d text;
begin
  foreach f in array array['public.vendor_metrics(uuid, date, date)'::regprocedure, 'public.vendor_attention(uuid)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position('demo_vendor_allowed' in d) = 0 then
      d := regexp_replace(d, E'\nbegin\\s*\n',
             E'\nbegin\n  if not public.demo_vendor_allowed(p_vendor) then raise exception ''Not authorised'' using errcode = ''42501''; end if;\n');
      if position('demo_vendor_allowed' in d) = 0 then raise exception 'Could not add scope check to %', f; end if;
      execute d;
    end if;
  end loop;
end $$;

-- Trigger function only; never callable through the API.
revoke execute on function public._tag_demo_row() from public, anon, authenticated;
