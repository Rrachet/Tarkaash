-- "Ask Tarkkash" demo assistant: daily question quota, per visitor and site-wide.
-- The app passes a salted hash of the visitor's IP; no raw IPs or messages are stored.

create table if not exists public.assist_usage (
  day    date    not null default current_date,
  client text    not null,
  count  integer not null default 0,
  primary key (day, client)
);

alter table public.assist_usage enable row level security;
-- No policies: only the function below touches this table.

create or replace function public.assist_take(p_client text, p_per_client integer, p_daily integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
  v_mine  integer;
begin
  if p_client is null or length(p_client) < 16 or length(p_client) > 128 then
    return false;
  end if;

  -- Keep the table small.
  delete from public.assist_usage where day < current_date - 7;

  select coalesce(sum(count), 0) into v_total from public.assist_usage where day = current_date;
  if v_total >= least(greatest(p_daily, 0), 5000) then
    return false;
  end if;

  insert into public.assist_usage as u (day, client, count)
  values (current_date, p_client, 1)
  on conflict (day, client) do update set count = u.count + 1
  returning count into v_mine;

  return v_mine <= least(greatest(p_per_client, 0), 200);
end;
$$;

revoke all on function public.assist_take(text, integer, integer) from public;
grant execute on function public.assist_take(text, integer, integer) to anon, authenticated;
