-- 0018: Posts. Vendors publish a post (headline, caption, up to 4 photos). Every new or edited post waits
-- for the Tarkkash team, which promises to review it within 30 minutes. Approved posts go live in the
-- public /posts feed, where signed-in people can upvote them, and followers are told about them.

alter table public.vendor_updates
  add column if not exists image_urls text[] not null default '{}',
  add column if not exists submitted_at timestamptz,
  add column if not exists approval_due_at timestamptz,
  add column if not exists sla_reminded_at timestamptz,
  add column if not exists sla_overdue_at timestamptz,
  add column if not exists published_at timestamptz,
  add column if not exists upvote_count integer not null default 0;

alter table public.vendor_updates drop constraint if exists vendor_updates_images_max;
alter table public.vendor_updates add constraint vendor_updates_images_max check (cardinality(image_urls) <= 4);
alter table public.vendor_updates drop constraint if exists vendor_updates_title_len;
alter table public.vendor_updates add constraint vendor_updates_title_len check (char_length(title) between 3 and 120) not valid;
alter table public.vendor_updates drop constraint if exists vendor_updates_body_len;
alter table public.vendor_updates add constraint vendor_updates_body_len check (body is null or char_length(body) <= 1500) not valid;

update public.vendor_updates set published_at = created_at where moderation = 'approved' and published_at is null;

create index if not exists vendor_updates_feed_idx on public.vendor_updates (published_at desc) where moderation = 'approved';
create index if not exists vendor_updates_pending_due_idx on public.vendor_updates (approval_due_at) where moderation = 'pending';

-- Photos count as content: changing them sends the post back for review.
create or replace function public.guard_moderation() returns trigger
language plpgsql security definer set search_path = public as $$
declare changed boolean := false;
begin
  if auth.uid() is null then return new; end if;            -- server maintenance / seed
  if public.is_admin() then
    if tg_op = 'INSERT' and new.moderation = 'pending' then new.moderation := 'approved'; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    changed := true;
  elsif tg_table_name = 'services' then
    changed := (new.title, new.description, new.image_url, new.attributes, new.price_amount, new.price_unit, new.price_type)
               is distinct from (old.title, old.description, old.image_url, old.attributes, old.price_amount, old.price_unit, old.price_type);
  elsif tg_table_name = 'vendor_updates' then
    changed := (new.title, new.body, new.image_urls) is distinct from (old.title, old.body, old.image_urls);
  elsif tg_table_name = 'vendor_media' then
    changed := (new.url, new.caption) is distinct from (old.url, old.caption);
  end if;
  if changed then
    new.moderation := case when public.moderation_required() then 'pending'::public.moderation_status else 'approved'::public.moderation_status end;
    new.moderation_note := null; new.moderated_by := null; new.moderated_at := null;
  else
    new.moderation := old.moderation; new.moderation_note := old.moderation_note;
    new.moderated_by := old.moderated_by; new.moderated_at := old.moderated_at;
  end if;
  return new;
end $$;

-- Runs after vendor_updates_moderation (triggers fire in name order): stamps the 30-minute due time and
-- the publish time, and stops anyone editing counters or timestamps directly.
create or replace function public.post_lifecycle() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then                                -- server maintenance / seed / cron
    if new.moderation = 'approved' and new.published_at is null then new.published_at := coalesce(new.created_at, now()); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.upvote_count := 0; new.published_at := null; new.submitted_at := null; new.approval_due_at := null;
    new.sla_reminded_at := null; new.sla_overdue_at := null;
  else
    if coalesce(current_setting('tarkkash.counting', true), '') <> '1' then new.upvote_count := old.upvote_count; end if;
    new.published_at := old.published_at; new.submitted_at := old.submitted_at; new.approval_due_at := old.approval_due_at;
    new.sla_reminded_at := old.sla_reminded_at; new.sla_overdue_at := old.sla_overdue_at;
  end if;
  if new.moderation = 'pending' and (tg_op = 'INSERT' or old.moderation <> 'pending'
      or (new.title, new.body, new.image_urls) is distinct from (old.title, old.body, old.image_urls)) then
    new.submitted_at := now();
    new.approval_due_at := now() + interval '30 minutes';
    new.sla_reminded_at := null; new.sla_overdue_at := null;
  end if;
  if new.moderation = 'approved' and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
drop trigger if exists vendor_updates_sla on public.vendor_updates;
create trigger vendor_updates_sla before insert or update on public.vendor_updates
  for each row execute function public.post_lifecycle();

-- Alerts: the team when a post needs review, followers when a post goes live.
create or replace function public.post_alerts() returns trigger
language plpgsql security definer set search_path = public as $$
declare v public.vendors;
begin
  if auth.uid() is null then return new; end if;           -- seed / maintenance: no alerts
  select * into v from public.vendors where id = new.vendor_id;
  if new.moderation = 'pending' and new.approval_due_at is not null
     and (tg_op = 'INSERT' or old.approval_due_at is distinct from new.approval_due_at) then
    perform public.notify('admin', null, null,
      'New post to approve: ' || new.title || ' · by ' || to_char(new.approval_due_at at time zone 'Asia/Kolkata', 'HH12:MI AM'),
      coalesce(v.name, 'Vendor') || ' posted an update. Please review it within 30 minutes.', '/admin/moderation?kind=update');
  end if;
  if new.moderation = 'approved' and (tg_op = 'INSERT' or old.moderation <> 'approved') and v.status = 'active' then
    insert into public.notifications (audience, user_id, event, title, body, link)
    select 'user', f.user_id, 'post.published', 'New from ' || v.name || ': ' || new.title,
           left(coalesce(new.body, ''), 200), '/posts/' || new.id
      from public.follows f where f.vendor_id = new.vendor_id and f.notify_updates;
  end if;
  return new;
end $$;
drop trigger if exists vendor_updates_alerts on public.vendor_updates;
create trigger vendor_updates_alerts after insert or update on public.vendor_updates
  for each row execute function public.post_alerts();

-- ---------- Upvotes ----------
create table if not exists public.post_upvotes (
  post_id uuid not null references public.vendor_updates (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_upvotes_user_idx on public.post_upvotes (user_id);
alter table public.post_upvotes enable row level security;
drop policy if exists post_upvotes_own_read on public.post_upvotes;
create policy post_upvotes_own_read on public.post_upvotes for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on public.post_upvotes from anon, authenticated;

create or replace function public.toggle_post_upvote(p_post uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_on boolean; v_count integer;
begin
  if auth.uid() is null then raise exception 'Please sign in to upvote' using errcode = '42501'; end if;
  if not exists (select 1 from public.vendor_updates u join public.vendors v on v.id = u.vendor_id
                  where u.id = p_post and u.moderation = 'approved' and v.status = 'active') then
    raise exception 'Post not found';
  end if;
  if not public.hit_rate_limit('upvote:' || auth.uid(), 120, interval '1 hour') then
    raise exception 'Too many upvotes. Please try again later.';
  end if;
  delete from public.post_upvotes where post_id = p_post and user_id = auth.uid();
  if found then v_on := false;
  else
    insert into public.post_upvotes (post_id, user_id) values (p_post, auth.uid());
    v_on := true;
  end if;
  perform set_config('tarkkash.counting', '1', true);
  update public.vendor_updates set upvote_count = greatest(0, upvote_count + case when v_on then 1 else -1 end)
   where id = p_post returning upvote_count into v_count;
  perform set_config('tarkkash.counting', '', true);
  return jsonb_build_object('upvoted', v_on, 'count', v_count);
end $$;
revoke execute on function public.toggle_post_upvote(uuid) from public, anon;
grant execute on function public.toggle_post_upvote(uuid) to authenticated;

-- ---------- 30-minute promise: reminder 10 minutes before, alert when missed ----------
create or replace function public.post_sla_sweep() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select u.id, u.title, v.name from public.vendor_updates u join public.vendors v on v.id = u.vendor_id
            where u.moderation = 'pending' and u.approval_due_at is not null and u.sla_reminded_at is null
              and u.approval_due_at - now() <= interval '10 minutes' and u.approval_due_at > now()
  loop
    perform public.notify('admin', null, null, 'Post approval due in 10 minutes: ' || r.title,
      r.name || ' is waiting for their post to go live.', '/admin/moderation?kind=update');
    update public.vendor_updates set sla_reminded_at = now() where id = r.id;
  end loop;
  for r in select u.id, u.title, v.name from public.vendor_updates u join public.vendors v on v.id = u.vendor_id
            where u.moderation = 'pending' and u.approval_due_at is not null and u.sla_overdue_at is null
              and u.approval_due_at <= now()
  loop
    perform public.notify('admin', null, null, 'Overdue post approval: ' || r.title,
      'The 30-minute promise to ' || r.name || ' has passed. Please review it now.', '/admin/moderation?kind=update');
    update public.vendor_updates set sla_overdue_at = now(), sla_reminded_at = coalesce(sla_reminded_at, now()) where id = r.id;
  end loop;
end $$;
revoke execute on function public.post_sla_sweep() from public, anon, authenticated;

select cron.unschedule('post-sla') where exists (select 1 from cron.job where jobname = 'post-sla');
select cron.schedule('post-sla', '*/5 * * * *', 'select public.post_sla_sweep()');

-- Moderation notices for posts link to the vendor's Posts page.
create or replace function public.admin_moderate(p_kind text, p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_vendor uuid; v_title text; v_table text;
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
  v_table := case p_kind when 'service' then 'services' when 'update' then 'vendor_updates' when 'media' then 'vendor_media' end;
  if v_table is null then raise exception 'Unknown content type'; end if;
  if p_action not in ('approve', 'reject', 'delete') then raise exception 'Unknown action'; end if;
  if p_action in ('reject', 'delete') and coalesce(length(trim(p_note)), 0) < 3 then
    raise exception 'Please give a short reason';
  end if;
  execute format('select vendor_id, %s from public.%I where id = $1',
                 case p_kind when 'service' then 'title' when 'update' then 'title' else 'coalesce(caption, ''Photo'')' end, v_table)
    into v_vendor, v_title using p_id;
  if v_vendor is null then raise exception 'Content not found'; end if;

  if p_action = 'delete' then
    execute format('delete from public.%I where id = $1', v_table) using p_id;
  else
    execute format('update public.%I set moderation = $1, moderation_note = $2, moderated_by = auth.uid(), moderated_at = now() where id = $3', v_table)
      using (case p_action when 'approve' then 'approved' else 'rejected' end)::public.moderation_status, nullif(trim(p_note), ''), p_id;
  end if;

  perform public.notify('vendor', v_vendor, null,
    case p_action
      when 'approve' then case p_kind when 'update' then 'Your post is live: ' else 'Approved: ' end
      when 'reject' then 'Not approved: ' else 'Removed by Tarkkash: ' end || coalesce(v_title, p_kind),
    p_note,
    case p_kind when 'service' then '/vendor/services'
                when 'update' then case p_action when 'approve' then '/posts/' || p_id else '/vendor/posts' end
                else '/vendor/profile' end);
  perform public.write_audit('content.' || p_action, p_kind, p_id::text, jsonb_build_object('vendor_id', v_vendor, 'title', v_title, 'note', p_note));
end $$;

-- ---------- Sample posts for the demo vendors (photos from their existing services) ----------
update public.vendor_updates u set image_urls = x.imgs
  from (values
    ('meeras-home-baking', 'Diwali hampers now open', array['https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=1200&h=900&q=80', 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1200&h=900&q=80']),
    ('wings-in-air-tours-and-travel', 'December Kerala departures', array['https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1200&h=900&q=80']),
    ('rohans-home-kitchen', 'New: millet lunch option', array['https://images.unsplash.com/photo-1680993032090-1ef7ea9b51e5?auto=format&fit=crop&w=1200&h=900&q=80'])
  ) as x(slug, title, imgs)
  join public.vendors v on v.slug = x.slug
 where u.vendor_id = v.id and u.title = x.title and cardinality(u.image_urls) = 0;

insert into public.vendor_updates (vendor_id, title, body, image_urls, moderation, created_at, published_at, upvote_count)
select v.id, x.title, x.body, x.imgs, 'approved'::public.moderation_status, now() - x.age, now() - x.age, x.votes
  from (values
    ('glow-by-ananya', 'Bridal trial slots for the winter season', 'Book a full bridal look trial at home in Kondapur or Gachibowli. Trial cost is adjusted against your wedding booking.', array['https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=1200&h=900&q=80', 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1200&h=900&q=80'], interval '3 hours', 42),
    ('utsav-events-and-decor', 'Birthday decor packages from ₹4,999', 'Balloon arches, name boards and a cake table set up at your home in under two hours. Theme photos on request.', array['https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&h=900&q=80'], interval '6 hours', 37),
    ('fitlife-with-arjun', 'Weekend yoga in KBR Park starts Saturday', 'A friendly 60-minute group session for beginners, 7 AM every Saturday and Sunday. Mats provided for the first class.', array['https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&h=900&q=80'], interval '20 hours', 28),
    ('sparkle-home-cleaning', 'Pre-festival deep cleaning, 15% off this month', 'Kitchen degreasing, bathroom descaling and sofa shampoo in one visit. Trained, verified team with all equipment.', array['https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&h=900&q=80'], interval '1 day 4 hours', 19),
    ('brightsteps-tutors', 'Board exam revision batches for Class 10', 'Small batches of six, maths and science, with weekly mock tests and parent updates on WhatsApp.', array['https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&h=900&q=80'], interval '2 days', 24),
    ('henna-art-by-zoya', 'Bridal mehendi bookings open for February', 'Traditional and Arabic designs with organic henna. Family packages for the sangeet night.', array['https://images.unsplash.com/photo-1730003873829-09b4b16444c1?auto=format&fit=crop&w=1200&h=900&q=80'], interval '3 days', 31)
  ) as x(slug, title, body, imgs, age, votes)
  join public.vendors v on v.slug = x.slug and v.is_demo
 where not exists (select 1 from public.vendor_updates u where u.vendor_id = v.id and u.title = x.title);

update public.vendor_updates u set upvote_count = x.votes
  from (values ('Diwali hampers now open', 56), ('December Kerala departures', 33), ('New: millet lunch option', 17)) as x(title, votes)
 where u.title = x.title and u.upvote_count = 0
   and exists (select 1 from public.vendors v where v.id = u.vendor_id and v.is_demo);
