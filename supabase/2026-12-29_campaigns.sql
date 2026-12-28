-- Campaigns and the dashboard at bentomint.dev/app/.
-- Visitors can add a campaign. Founders see only their own. Owners (private.owners) run all of them.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table private.owners (user_id uuid primary key references auth.users on delete cascade);
revoke all on private.owners from public, anon, authenticated;
alter table private.owners enable row level security;

create function private.is_owner() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from private.owners where user_id = (select auth.uid())) $$;
revoke execute on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null,
  app_url text not null check (char_length(app_url) between 4 and 300 and app_url ~ '^https?://'),
  email text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  videos smallint not null check (videos between 1 and 5),
  creator_budget integer not null check (creator_budget in (0, 300, 500, 1000)),
  about text not null check (char_length(about) between 3 and 1000),
  docs text not null default '' check (char_length(docs) <= 500),
  status text not null default 'review' check (status in ('review','pay','running','done','declined','refunded')),
  pay_url text check (pay_url ~ '^https://' and char_length(pay_url) <= 500),
  paid_on date,
  created_at timestamptz not null default now()
);
create index campaigns_user_idx on public.campaigns (user_id);
create index campaigns_email_idx on public.campaigns (lower(email));
create index campaigns_created_idx on public.campaigns (created_at);

create table public.creators (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  channel_url text not null check (channel_url ~ '^https://(www\.)?youtube\.com/' and char_length(channel_url) <= 300),
  topic text not null default '' check (char_length(topic) <= 160),
  subs integer check (subs >= 0),
  views integer[] not null default '{}' check (cardinality(views) <= 12),
  why text not null default '' check (char_length(why) <= 600),
  stage text not null default 'picked' check (stage in ('picked','approved','contacted','offer','negotiating','agreed','filming','live','passed','declined')),
  price integer check (price between 0 and 100000),
  counter integer check (counter between 0 and 100000),
  plan text not null default '' check (char_length(plan) <= 300),
  goes_live date,
  video_url text check (video_url ~ '^https://((www\.)?youtube\.com|youtu\.be)/' and char_length(video_url) <= 300),
  video_views integer check (video_views >= 0),
  created_at timestamptz not null default now(),
  check (stage <> 'offer' or price is not null),
  check (stage <> 'live' or video_url is not null)
);
create index creators_campaign_idx on public.creators (campaign_id);

-- how to reach a creator: owners only
create table public.creator_contacts (creator_id uuid primary key references public.creators on delete cascade, contact text not null default '' check (char_length(contact) <= 1000));

create table public.messages (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.campaigns on delete cascade,
  creator_id uuid references public.creators on delete cascade,
  sender text not null check (sender in ('founder','bentomint','creator')),
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index messages_campaign_idx on public.messages (campaign_id, created_at);
create index messages_creator_idx on public.messages (creator_id);

create table public.events (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.campaigns on delete cascade,
  creator_id uuid references public.creators on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index events_campaign_idx on public.events (campaign_id, created_at desc);
create index events_creator_idx on public.events (creator_id);

alter table public.campaigns enable row level security;
alter table public.creators enable row level security;
alter table public.creator_contacts enable row level security;
alter table public.messages enable row level security;
alter table public.events enable row level security;
revoke all on public.campaigns, public.creators, public.creator_contacts, public.messages, public.events from anon, authenticated;

grant insert (app_url, email, videos, creator_budget, about, docs) on public.campaigns to anon;
grant insert (app_url, email, videos, creator_budget, about, docs, user_id) on public.campaigns to authenticated;
grant select on public.campaigns to authenticated;
grant update (status, pay_url, paid_on) on public.campaigns to authenticated;
grant select, insert, update, delete on public.creators, public.creator_contacts to authenticated;
grant select, insert on public.messages to authenticated;
grant select on public.events to authenticated;

create policy visitor_adds on public.campaigns for insert to anon with check (user_id is null);
create policy founder_adds on public.campaigns for insert to authenticated with check (user_id = (select auth.uid()) and lower(email) = lower((select auth.jwt()) ->> 'email'));
create policy reads on public.campaigns for select to authenticated using (user_id = (select auth.uid()) or (select private.is_owner()));
create policy owner_updates on public.campaigns for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

create policy reads on public.creators for select to authenticated using ((select private.is_owner()) or campaign_id in (select id from public.campaigns where user_id = (select auth.uid())));
create policy owner_adds on public.creators for insert to authenticated with check ((select private.is_owner()));
create policy owner_updates on public.creators for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy owner_deletes on public.creators for delete to authenticated using ((select private.is_owner()));
create policy owner_all on public.creator_contacts for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

create policy reads on public.messages for select to authenticated using ((select private.is_owner()) or campaign_id in (select id from public.campaigns where user_id = (select auth.uid())));
create policy writes on public.messages for insert to authenticated with check (
  ((select private.is_owner()) and sender <> 'founder')
  or (sender = 'founder' and creator_id is null and campaign_id in (select id from public.campaigns where user_id = (select auth.uid()))));
create policy reads on public.events for select to authenticated using ((select private.is_owner()) or campaign_id in (select id from public.campaigns where user_id = (select auth.uid())));

-- A slow-down for robots: 10 campaigns a day per email, 300 a day in total.
create function private.campaign_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.campaigns where lower(email) = lower(new.email) and created_at > now() - interval '1 day') >= 10
  or (select count(*) from public.campaigns where created_at > now() - interval '1 day') >= 300 then
    raise exception 'too_many' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger campaign_limit before insert on public.campaigns for each row execute function private.campaign_limit();

-- The "Latest" list writes itself.
create function private.log_creator() returns trigger language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if tg_op = 'UPDATE' and new.stage = old.stage and new.price is not distinct from old.price then return new; end if;
  t := case new.stage
    when 'picked' then new.name || ' is ready for you to check'
    when 'approved' then new.name || ' is approved for a pitch'
    when 'contacted' then 'We wrote to ' || new.name
    when 'offer' then new.name || case when new.price = 0 then ' would do it for free access' else ' asked for $' || new.price end
    when 'negotiating' then 'You offered ' || new.name || ' $' || coalesce(new.counter, 0)
    when 'agreed' then new.name || ' is confirmed'
    when 'filming' then new.name || ' is making the video'
    when 'live' then new.name || '’s video is live'
    when 'passed' then new.name || ' is off your list'
    when 'declined' then new.name || ' said no this time' end;
  if tg_op = 'UPDATE' and new.stage = old.stage and new.stage <> 'offer' then return new; end if;
  insert into public.events (campaign_id, creator_id, body) values (new.campaign_id, new.id, t);
  return new;
end $$;
create trigger log_creator after insert or update on public.creators for each row execute function private.log_creator();

create function private.log_campaign() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.events (campaign_id, body) values (new.id, case new.status
      when 'review' then 'We are checking the fit' when 'pay' then 'Your payment link is ready' when 'running' then 'Your campaign started'
      when 'done' then 'Your campaign is finished' when 'declined' then 'We can’t take this campaign' else 'Your fee was refunded' end);
  end if;
  return new;
end $$;
create trigger log_campaign after update on public.campaigns for each row execute function private.log_campaign();
revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_owner() to authenticated;

-- A founder may only answer what is waiting for them.
create function public.creator_answer(p_creator uuid, p_action text, p_amount integer default null) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.creators; nx text;
begin
  select k.* into r from public.creators k join public.campaigns c on c.id = k.campaign_id
   where k.id = p_creator and c.user_id = (select auth.uid()) for update of k;
  if not found then raise exception 'not_found'; end if;
  nx := case when p_action = 'approve' and r.stage = 'picked' then 'approved'
             when p_action = 'approve' and r.stage = 'offer' then 'agreed'
             when p_action = 'pass' and r.stage in ('picked','offer') then 'passed'
             when p_action = 'less' and r.stage = 'offer' and p_amount between 1 and r.price - 1 then 'negotiating' end;
  if nx is null then raise exception 'not_allowed'; end if;
  -- the price they saw must still be the price
  if p_action = 'approve' and r.stage = 'offer' and p_amount is distinct from r.price then raise exception 'price_changed'; end if;
  update public.creators set stage = nx, counter = case when nx = 'negotiating' then p_amount else counter end where id = p_creator;
  return nx;
end $$;
revoke execute on function public.creator_answer(uuid, text, integer) from public, anon;
grant execute on function public.creator_answer(uuid, text, integer) to authenticated;

-- Campaigns sent from the website before signing in: attach them to the Google account with that email.
create function public.claim_campaigns() returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; mail text;
begin
  select lower(i.identity_data ->> 'email') into mail from auth.identities i
   where i.user_id = (select auth.uid()) and i.provider = 'google' and (i.identity_data ->> 'email_verified')::boolean is true limit 1;
  if mail is null then return 0; end if;
  update public.campaigns set user_id = (select auth.uid()) where user_id is null and lower(email) = mail;
  get diagnostics n = row_count; return n;
end $$;
revoke execute on function public.claim_campaigns() from public, anon;
grant execute on function public.claim_campaigns() to authenticated;

create function public.am_owner() returns boolean language sql stable security invoker set search_path = '' as $$ select private.is_owner() $$;
revoke execute on function public.am_owner() from public, anon;
grant execute on function public.am_owner() to authenticated;
