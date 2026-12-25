-- Signups for the TruckAuditCheck binder. Visitors can add a row but cannot read any.
create table public.truck_signups (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 5 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  source text not null default 'audit-check' check (char_length(source) <= 40),
  created_at timestamptz not null default now()
);
alter table public.truck_signups enable row level security;
revoke all on public.truck_signups from anon, authenticated;
grant insert (email, source) on public.truck_signups to anon;
create policy truck_signup_insert on public.truck_signups for insert to anon with check (true);
