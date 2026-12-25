-- Requests from the Smallshout page. Visitors can add a row but cannot read any.
create table public.creator_requests (
  id bigint generated always as identity primary key,
  app_url text not null check (char_length(app_url) between 4 and 300),
  audience text not null default '' check (char_length(audience) <= 200),
  email text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);
alter table public.creator_requests enable row level security;
revoke all on public.creator_requests from anon, authenticated;
grant insert (app_url, audience, email) on public.creator_requests to anon;
create policy creator_request_insert on public.creator_requests for insert to anon with check (true);
