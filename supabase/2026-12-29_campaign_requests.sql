-- Campaigns sent from bentomint.dev. Visitors can add a row and nothing else; read them in the dashboard.
create table if not exists public.campaign_requests (
  id bigint generated always as identity primary key,
  app_url text not null check (char_length(app_url) between 4 and 300),
  email text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  videos smallint not null check (videos between 1 and 5),
  creator_budget integer not null check (creator_budget in (0, 300, 500, 1000)),
  about text not null check (char_length(about) between 3 and 1000),
  docs text not null default '' check (char_length(docs) <= 500),
  status text not null default 'new',
  created_at timestamptz not null default now()
);
alter table public.campaign_requests enable row level security;
revoke all on public.campaign_requests from anon, authenticated;
grant insert (app_url, email, videos, creator_budget, about, docs) on public.campaign_requests to anon;
create policy campaign_request_insert on public.campaign_requests for insert to anon with check (true);
