-- 0016: mandatory vendor registration (fields from the "Quick Vendor Interest Form") and a
-- 2-hour approval promise: due time on every application, reminder at 90 minutes, overdue alert.

create extension if not exists pg_cron;

alter table public.vendors
  add column if not exists owner_name text,
  add column if not exists website text,
  add column if not exists help_with text[] not null default '{}',
  add column if not exists applicant_notes text,
  add column if not exists submitted_at timestamptz,
  add column if not exists approval_due_at timestamptz,
  add column if not exists approved_at timestamptz,
  add column if not exists sla_reminded_at timestamptz,
  add column if not exists sla_overdue_at timestamptz;
create index if not exists vendors_pending_due_idx on public.vendors (approval_due_at) where status = 'pending';

create or replace function public.create_vendor_application(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_name text := nullif(trim(p ->> 'business_name'), '');
  v_owner text := nullif(trim(p ->> 'full_name'), '');
  v_cat uuid := nullif(p ->> 'category_id', '')::uuid;
  v_phone text := nullif(regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9+]', '', 'g'), '');
  v_address text := nullif(trim(p ->> 'address'), '');
  v_website text := nullif(trim(p ->> 'website'), '');
  v_notes text := nullif(trim(p ->> 'notes'), '');
  v_help text[];
  v_due timestamptz := now() + interval '2 hours';
  v_slug text;
  v public.vendors;
  t public.support_tickets;
  prof public.profiles;
begin
  if auth.uid() is null then raise exception 'Please sign in to register as a vendor' using errcode = '42501'; end if;
  if exists (select 1 from public.vendor_members where user_id = auth.uid()) then
    raise exception 'Your account already has a vendor registration.';
  end if;
  if v_name is null or length(v_name) < 2 then raise exception 'Please enter your business or brand name.'; end if;
  if v_owner is null or length(v_owner) < 2 then raise exception 'Please enter your name.'; end if;
  if v_cat is null or not exists (select 1 from public.categories where id = v_cat) then
    raise exception 'Please choose a business category.';
  end if;
  if nullif(trim(p ->> 'locality'), '') is null then raise exception 'Please enter your locality.'; end if;
  if v_phone is null or v_phone !~ '^\+?[0-9]{10,13}$' then raise exception 'Please enter a valid phone / WhatsApp number.'; end if;
  if v_address is null then raise exception 'Please enter your business address.'; end if;
  if coalesce((p ->> 'consent')::boolean, false) is not true then
    raise exception 'Please confirm you have read the registration terms.';
  end if;
  if v_website is not null and length(v_website) > 200 then raise exception 'Website link is too long.'; end if;
  if v_notes is not null and length(v_notes) > 2000 then raise exception 'Please keep notes under 2000 characters.'; end if;
  select coalesce(array_agg(distinct x), '{}') into v_help
    from jsonb_array_elements_text(coalesce(p -> 'help_with', '[]'::jsonb)) x
   where x in ('visibility', 'enquiries', 'promotions', 'online_profile', 'other');
  if not public.hit_rate_limit('vapp:' || auth.uid(), 3, interval '1 day') then
    raise exception 'Too many registrations today. Please try again tomorrow.';
  end if;

  v_slug := public.slugify(v_name);
  if v_slug = '' then v_slug := 'provider'; end if;
  if exists (select 1 from public.vendors where slug = v_slug) then
    v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
  end if;

  insert into public.vendors (owner_user_id, slug, name, tagline, description, locality, city, service_area,
                              primary_category_id, status, phone, address, owner_name, website, help_with,
                              applicant_notes, submitted_at, approval_due_at)
  values (auth.uid(), v_slug, v_name, nullif(trim(p ->> 'tagline'), ''), nullif(trim(p ->> 'description'), ''),
          trim(p ->> 'locality'), coalesce(nullif(trim(p ->> 'city'), ''), 'Hyderabad'),
          coalesce(array(select trim(x) from unnest(string_to_array(coalesce(p ->> 'service_area', ''), ',')) x where trim(x) <> ''), '{}'),
          v_cat, 'pending', v_phone, v_address, v_owner, v_website, v_help, v_notes, now(), v_due)
  returning * into v;
  insert into public.vendor_members (vendor_id, user_id, member_role) values (v.id, auth.uid(), 'owner');
  insert into public.vendor_categories (vendor_id, category_id) values (v.id, v_cat);

  update public.profiles set phone = coalesce(phone, v_phone), full_name = coalesce(nullif(full_name, ''), v_owner)
   where id = auth.uid();

  select * into prof from public.profiles where id = auth.uid();
  insert into public.support_tickets (topic, name, email, phone, message, details, linked_type, linked_id, user_id, queue, consent_at)
  values ('listing', v_owner, prof.email, v_phone, 'New vendor registration: ' || v_name, p, 'vendor', v.id, auth.uid(), 'onboarding', now())
  returning * into t;

  perform public.notify('admin', null, null,
    'New vendor registration: ' || v_name || ' · approve by ' || to_char(v_due at time zone 'Asia/Kolkata', 'HH12:MI AM'),
    v_owner || ' · ' || v.locality || ', ' || v.city || ' · ' || v_phone, '/admin/approvals');
  perform public.notify('vendor', v.id, null, 'Registration received: ' || v_name,
    'Thank you. The Tarkkash team will verify your details and approve your registration within 2 hours.', '/vendor/register');
  perform public.write_audit('vendor.applied', 'vendor', v.id::text, jsonb_build_object('ticket', t.ref_code));
  return jsonb_build_object('vendor_id', v.id, 'slug', v.slug, 'ref_code', t.ref_code, 'approval_due_at', v_due);
end $$;

create or replace function public.admin_set_vendor_status(p_vendor uuid, p_status public.vendor_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v public.vendors;
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
  select * into v from public.vendors where id = p_vendor for update;
  if not found then raise exception 'Vendor not found'; end if;
  if p_status = 'rejected' and nullif(trim(coalesce(p_note, '')), '') is null and v.status = 'pending' then
    raise exception 'Please give a reason so the vendor knows what to fix.';
  end if;
  update public.vendors
     set status = p_status,
         approved_at = case when p_status = 'active' then coalesce(approved_at, now()) else approved_at end
   where id = p_vendor;
  if p_status = 'active' then
    update public.profiles set role = 'vendor'
     where id in (select user_id from public.vendor_members where vendor_id = p_vendor) and role = 'customer';
  end if;
  if p_status = 'active' and v.status = 'pending' then
    perform public.notify('vendor', p_vendor, null, 'Your Tarkkash vendor registration is approved',
      coalesce(p_note, 'Welcome to Tarkkash. Sign in to add your services, prices and photos.'), '/vendor');
  elsif p_status = 'rejected' then
    perform public.notify('vendor', p_vendor, null, 'Registration not approved: ' || v.name, p_note, '/vendor/register');
  else
    perform public.notify('vendor', p_vendor, null, 'Listing status: ' || p_status, p_note, '/vendor/profile');
  end if;
  perform public.write_audit('vendor.status', 'vendor', p_vendor::text, jsonb_build_object('from', v.status, 'to', p_status, 'note', p_note));
end $$;

-- Reminds the team before the 2-hour promise is missed, and once more if it is.
create or replace function public.vendor_sla_sweep() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id, name, approval_due_at from public.vendors
            where status = 'pending' and approval_due_at is not null and sla_reminded_at is null
              and approval_due_at - now() <= interval '30 minutes' and approval_due_at > now()
  loop
    perform public.notify('admin', null, null, 'Approval due in 30 minutes: ' || r.name,
      'Vendor registration waiting for approval.', '/admin/approvals');
    update public.vendors set sla_reminded_at = now() where id = r.id;
  end loop;
  for r in select id, name from public.vendors
            where status = 'pending' and approval_due_at is not null and sla_overdue_at is null and approval_due_at <= now()
  loop
    perform public.notify('admin', null, null, 'Overdue vendor approval: ' || r.name,
      'The 2-hour approval promise has passed. Please review it now.', '/admin/approvals');
    update public.vendors set sla_overdue_at = now(), sla_reminded_at = coalesce(sla_reminded_at, now()) where id = r.id;
  end loop;
end $$;
revoke execute on function public.vendor_sla_sweep() from public, anon, authenticated;

select cron.unschedule('vendor-sla') where exists (select 1 from cron.job where jobname = 'vendor-sla');
select cron.schedule('vendor-sla', '*/10 * * * *', 'select public.vendor_sla_sweep()');
