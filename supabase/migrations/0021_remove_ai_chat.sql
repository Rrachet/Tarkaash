-- 0021: the "Ask Tarkkash" AI chat was removed; drop its usage counter.
drop function if exists public.assist_take(text, integer, integer);
drop table if exists public.assist_usage;
