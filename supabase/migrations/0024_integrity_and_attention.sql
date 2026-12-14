-- 0024: public trust stats, attention panels for vendors and staff, and duplicate guards.
-- Additive only: new functions and indexes, plus guarded replacements of notify() and record_payment().

-- ---------- Public trust stats (aggregates only, never order rows) ----------
create or replace function public.public_vendor_stats(p_ids uuid[])
returns table (vendor_id uuid, response_minutes numeric, response_sample int, completed_orders int, member_since timestamptz)
language sql stable security definer set search_path = public as $$
  select v.id,
         (select round((percentile_cont(0.5) within group (order by extract(epoch from o.first_response_at - o.created_at) / 60))::numeric)
            from public.orders o where o.vendor_id = v.id and o.first_response_at is not null),
         (select count(*)::int from public.orders o where o.vendor_id = v.id and o.first_response_at is not null),
         (select count(*)::int from public.orders o where o.vendor_id = v.id
             and o.status in ('completed', 'payment_recorded', 'submitted', 'closed')),
         coalesce(v.approved_at, v.created_at)
    from public.vendors v
   where v.id = any (p_ids) and v.status = 'active' and cardinality(p_ids) <= 200;
$$;
revoke all on function public.public_vendor_stats(uuid[]) from public;
grant execute on function public.public_vendor_stats(uuid[]) to anon, authenticated;

-- ---------- Vendor "needs your attention" ----------
create or replace function public.vendor_attention(p_vendor uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not (public.is_vendor_member(p_vendor) or public.is_staff()) then
    raise exception 'You do not have access to this business' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'new_orders', (select count(*) from public.orders where vendor_id = p_vendor and status = 'new'),
    'new_overdue', (select count(*) from public.orders where vendor_id = p_vendor and status = 'new' and created_at < now() - interval '2 hours'),
    'oldest_new', (select min(created_at) from public.orders where vendor_id = p_vendor and status = 'new'),
    'upcoming', (select count(*) from public.orders where vendor_id = p_vendor and status in ('accepted', 'in_progress')
                   and scheduled_for between now() - interval '12 hours' and now() + interval '48 hours'),
    'unpaid', (select count(*) from public.orders where vendor_id = p_vendor and status = 'completed'),
    'rejected_payments', (select count(*) from public.payments p join public.orders o on o.id = p.order_id
                           where o.vendor_id = p_vendor and p.status = 'rejected'
                             and o.status in ('completed', 'payment_recorded')
                             and not exists (select 1 from public.payments p2 where p2.order_id = o.id and p2.status <> 'rejected' and p2.created_at > p.created_at)),
    'unread', (select count(*) from public.notifications where audience = 'vendor' and vendor_id = p_vendor and read_at is null),
    'pending_posts', (select count(*) from public.vendor_updates where vendor_id = p_vendor and moderation = 'pending'),
    'pending_services', (select count(*) from public.services where vendor_id = p_vendor and moderation = 'pending')
  ) into r;
  return r;
end $$;
revoke all on function public.vendor_attention(uuid) from public, anon;
grant execute on function public.vendor_attention(uuid) to authenticated;

-- ---------- Staff operations panel ----------
create or replace function public.admin_attention()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_staff() then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'pending_vendors', (select count(*) from public.vendors where status = 'pending' and removed_at is null),
    'overdue_vendors', (select count(*) from public.vendors where status = 'pending' and removed_at is null and approval_due_at < now()),
    'oldest_pending_vendor', (select min(coalesce(submitted_at, created_at)) from public.vendors where status = 'pending' and removed_at is null),
    'unassigned', (select count(*) from public.enquiries where status = 'new'),
    'unassigned_old', (select count(*) from public.enquiries where status = 'new' and created_at < now() - interval '2 hours'),
    'oldest_unassigned', (select min(created_at) from public.enquiries where status = 'new'),
    'orders_no_response', (select count(*) from public.orders where status = 'new' and created_at < now() - interval '24 hours'),
    'orders_submitted', (select count(*) from public.orders where status = 'submitted'),
    'payments_to_verify', (select count(*) from public.payments where status = 'recorded'),
    'pending_posts', (select count(*) from public.vendor_updates where moderation = 'pending'),
    'overdue_posts', (select count(*) from public.vendor_updates where moderation = 'pending' and approval_due_at < now()),
    'pending_reviews', (select count(*) from public.reviews where status = 'pending'),
    'pending_services', (select count(*) from public.services where moderation = 'pending'),
    'pending_media', (select count(*) from public.vendor_media where moderation = 'pending'),
    'failed_deliveries', (select count(*) from public.notification_deliveries where status = 'failed' and created_at > now() - interval '7 days'),
    'stuck_notifications', (select count(*) from public.notifications where dispatched_at is null
                              and created_at between now() - interval '24 hours' and now() - interval '15 minutes'),
    'inactive_vendors', (select count(*) from public.vendors v where v.status = 'active'
                           and not exists (select 1 from public.orders o where o.vendor_id = v.id and o.created_at > now() - interval '30 days')
                           and not exists (select 1 from public.vendor_updates u where u.vendor_id = v.id and u.created_at > now() - interval '30 days')
                           and v.updated_at < now() - interval '30 days')
  ) into r;
  return r;
end $$;
revoke all on function public.admin_attention() from public, anon;
grant execute on function public.admin_attention() to authenticated;

-- ---------- Notifications: skip an identical notification sent moments ago ----------
create or replace function public.notify(p_audience text, p_vendor uuid, p_user uuid, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from public.notifications n
     where n.audience = p_audience
       and n.vendor_id is not distinct from p_vendor
       and n.user_id is not distinct from p_user
       and n.title = p_title
       and n.link is not distinct from p_link
       and n.created_at > now() - interval '2 minutes'
  ) then
    return;
  end if;
  insert into public.notifications (audience, vendor_id, user_id, title, body, link)
  values (p_audience, p_vendor, p_user, p_title, p_body, p_link);
end $$;

-- ---------- Payments: refuse the same payment recorded twice ----------
create or replace function public.record_payment(p_order uuid, p_amount numeric, p_method text, p_ref text default null, p_evidence text default null)
returns public.payments language plpgsql security definer set search_path = public as $function$
declare o public.orders; pay public.payments;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if not (public.is_vendor_member(o.vendor_id) or public.is_admin()) then
    raise exception 'You do not have access to this order' using errcode = '42501';
  end if;
  if o.status not in ('completed', 'payment_recorded') then
    raise exception 'Payments can be recorded once the order is completed.';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount received.'; end if;
  if p_method not in ('cash', 'upi', 'bank_transfer', 'card', 'other') then raise exception 'Choose a payment method.'; end if;
  if p_method <> 'cash' and coalesce(trim(p_ref), '') = '' then
    raise exception 'Add the transaction reference for non-cash payments.';
  end if;
  if exists (
    select 1 from public.payments p
     where p.order_id = o.id and p.status <> 'rejected'
       and ((nullif(trim(p_ref), '') is not null and p.transaction_ref = trim(p_ref))
            or (p.amount = p_amount and p.method = p_method and p.created_at > now() - interval '10 minutes'))
  ) then
    raise exception 'This payment has already been recorded for this order.' using errcode = '23505';
  end if;
  insert into public.payments (order_id, amount, method, transaction_ref, evidence_url, recorded_by, is_demo)
  values (o.id, p_amount, p_method, nullif(trim(p_ref), ''), nullif(trim(p_evidence), ''), auth.uid(), o.is_demo)
  returning * into pay;
  perform public.write_audit('payment.recorded', 'order', o.id::text,
                             jsonb_build_object('payment_id', pay.id, 'amount', p_amount, 'method', p_method));
  if o.status = 'completed' then
    perform public.transition_order(o.id, 'payment_recorded', 'Payment of ₹' || p_amount || ' recorded (' || p_method || ')');
  end if;
  return pay;
end $function$;

-- ---------- One live order per enquiry and vendor ----------
create unique index if not exists orders_one_live_per_enquiry_vendor
  on public.orders (enquiry_id, vendor_id)
  where enquiry_id is not null and status not in ('cancelled', 'declined');

-- ---------- Indexes for the new panels and filters ----------
create index if not exists orders_vendor_status_created_idx on public.orders (vendor_id, status, created_at desc);
create index if not exists enquiries_status_created_idx on public.enquiries (status, created_at);
create index if not exists notifications_undispatched_idx on public.notifications (created_at) where dispatched_at is null;
create index if not exists notifications_vendor_unread_idx on public.notifications (vendor_id) where read_at is null;
create index if not exists payments_order_status_idx on public.payments (order_id, status);
