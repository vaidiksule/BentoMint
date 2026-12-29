-- Waitlist signups and private visit counts for bentomint.dev/admin/. Needs 2026-12-29_campaigns.sql first.
create table public.waitlist (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  product_url text not null check (char_length(product_url) between 4 and 300 and product_url ~ '^https?://'),
  brief text not null default '' check (char_length(brief) <= 1000),
  source text not null default 'direct',
  referrer text not null default '',
  landing text not null default '/',
  country text not null default '',
  device text not null default '',
  created_at timestamptz not null default now()
);
create unique index waitlist_email_idx on public.waitlist (lower(email));
create index waitlist_created_idx on public.waitlist (created_at);

-- One row per page view. "visitor" is a one-day code that cannot be turned back into an IP address.
create table public.visits (
  id bigint generated always as identity primary key,
  visitor text not null,
  path text not null,
  source text not null,
  referrer text not null default '',
  country text not null default '',
  device text not null default '',
  created_at timestamptz not null default now()
);
create index visits_created_idx on public.visits (created_at);
create index visits_visitor_idx on public.visits (visitor, created_at);

-- The secret behind the daily code. Yesterday's is deleted, so old codes can never be worked out again.
create table private.day_salt (day date primary key, salt text not null);
alter table private.day_salt enable row level security;
revoke all on private.day_salt from public, anon, authenticated;

alter table public.waitlist enable row level security;
alter table public.visits enable row level security;
revoke all on public.waitlist, public.visits from anon, authenticated;
grant select, delete on public.waitlist to authenticated;
create policy owner_reads on public.waitlist for select to authenticated using ((select private.is_owner()));
create policy owner_deletes on public.waitlist for delete to authenticated using ((select private.is_owner()));

create function private.header(p text) returns text language sql stable set search_path = '' as
$$ select coalesce(nullif(current_setting('request.headers', true), '')::json ->> p, '') $$;

create function private.visitor_code() returns text language plpgsql volatile security definer set search_path = '' as $$
declare s text; d date := (now() at time zone 'utc')::date;
begin
  select salt into s from private.day_salt where day = d;
  if s is null then
    insert into private.day_salt values (d, gen_random_uuid()::text || gen_random_uuid()::text) on conflict (day) do nothing;
    delete from private.day_salt where day < d;
    select salt into s from private.day_salt where day = d;
  end if;
  return left(encode(sha256(convert_to(s || coalesce(nullif(private.header('cf-connecting-ip'), ''), split_part(private.header('x-forwarded-for'), ',', 1)) || private.header('user-agent'), 'utf8')), 'hex'), 24);
end $$;

create function private.tidy_source(p text) returns text language sql immutable set search_path = '' as
$$ select coalesce(nullif(left(regexp_replace(lower(coalesce(p, '')), '[^a-z0-9._ -]', '', 'g'), 40), ''), 'direct') $$;
create function private.device() returns text language sql stable set search_path = '' as
$$ select case when private.header('user-agent') ~* 'ipad|tablet' then 'Tablet' when private.header('user-agent') ~* 'mobi|iphone|android' then 'Phone' else 'Computer' end $$;
create function private.country() returns text language sql stable set search_path = '' as
$$ select case when private.header('cf-ipcountry') ~ '^[A-Z]{2}$' then private.header('cf-ipcountry') else '' end $$;

create function public.track_visit(p_path text, p_source text, p_referrer text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if private.header('user-agent') = '' or private.header('user-agent') ~* 'bot|crawl|spider|preview|headless|lighthouse|curl|python' then return; end if;
  v := private.visitor_code();
  if (select count(*) from public.visits where visitor = v and created_at > now() - interval '1 day') >= 60
  or (select count(*) from public.visits where created_at > now() - interval '1 day') >= 60000 then return; end if;
  insert into public.visits (visitor, path, source, referrer, country, device)
  values (v, left(regexp_replace(coalesce(p_path, '/'), '[?#].*$', ''), 120), private.tidy_source(p_source), left(coalesce(p_referrer, ''), 120), private.country(), private.device());
end $$;

-- Always answers the same way, so nobody can use it to find out who is on the list.
create function public.join_waitlist(p_email text, p_product text, p_brief text, p_source text, p_referrer text, p_landing text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.waitlist where created_at > now() - interval '1 day') >= 3000 then raise exception 'too_many'; end if;
  insert into public.waitlist (email, product_url, brief, source, referrer, landing, country, device)
  values (trim(p_email), trim(p_product), left(trim(coalesce(p_brief, '')), 1000), private.tidy_source(p_source), left(coalesce(p_referrer, ''), 120), left(regexp_replace(coalesce(p_landing, '/'), '[?#].*$', ''), 120), private.country(), private.device())
  on conflict (lower(email)) do nothing;
end $$;

create function public.admin_stats(p_days integer, p_zone text) returns json language plpgsql stable security definer set search_path = '' as $$
declare t0 timestamptz; d0 date; r json; n integer := least(greatest(p_days, 1), 365);
begin
  if not private.is_owner() then raise exception 'not_allowed'; end if;
  d0 := (now() at time zone p_zone)::date - (n - 1); t0 := d0::timestamp at time zone p_zone;
  with v as (select * from public.visits where created_at >= t0), w as (select * from public.waitlist where created_at >= t0),
  vs as (select source, count(distinct visitor) c from v group by 1), ws as (select source, count(*) c from w group by 1)
  select json_build_object(
    'visitors', (select count(distinct visitor) from v), 'views', (select count(*) from v), 'signups', (select count(*) from w),
    'total', (select count(*) from public.waitlist), 'live', (select count(distinct visitor) from public.visits where created_at > now() - interval '5 minutes'),
    'days', (select json_agg(json_build_object('day', g::date, 'visitors', (select count(distinct visitor) from v where (v.created_at at time zone p_zone)::date = g::date), 'signups', (select count(*) from w where (w.created_at at time zone p_zone)::date = g::date)) order by g) from generate_series(d0::timestamp, (now() at time zone p_zone)::date::timestamp, interval '1 day') g),
    'sources', (select coalesce(json_agg(x order by x.visitors desc, x.signups desc), '[]') from (select coalesce(vs.source, ws.source) as name, coalesce(vs.c, 0) as visitors, coalesce(ws.c, 0) as signups from vs full join ws on ws.source = vs.source order by 2 desc, 3 desc limit 30) x),
    'pages', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (select path as name, count(distinct visitor) as visitors from v group by 1 order by 2 desc limit 12) x),
    'countries', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (select country as name, count(distinct visitor) as visitors from v group by 1 order by 2 desc limit 12) x),
    'devices', (select coalesce(json_agg(x order by x.visitors desc), '[]') from (select device as name, count(distinct visitor) as visitors from v group by 1 order by 2 desc) x)
  ) into r;
  return r;
end $$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_owner() to authenticated;
revoke execute on function public.track_visit(text, text, text), public.join_waitlist(text, text, text, text, text, text), public.admin_stats(integer, text) from public, anon, authenticated;
grant execute on function public.track_visit(text, text, text), public.join_waitlist(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_stats(integer, text) to authenticated;
