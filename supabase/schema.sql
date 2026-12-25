-- 1. Create a table for public profiles
create table public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  plan_type text check (plan_type in ('free', 'pro')) default 'free',
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Set up Row Level Security (RLS)
alter table public.profiles enable row level security;

create policy "Users can view own profile" 
  on public.profiles for select 
  using (auth.uid() = id);

-- No update policy on purpose: only the payment webhook (service role) may change plan_type.
revoke insert, update, delete, truncate on public.profiles from anon, authenticated;

-- 3. Trigger to create a profile entry on signup
create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, plan_type)
  values (new.id, 'free');
  return new;
end;
$$ language plpgsql security definer set search_path = '';

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
