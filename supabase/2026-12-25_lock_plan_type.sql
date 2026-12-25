-- Applied December 25, 2026. Users can read their plan but only the payment webhook can change it.
drop policy if exists "Users can update own profile" on public.profiles;
revoke insert, update, delete, truncate on public.profiles from anon, authenticated;
alter function public.handle_new_user() set search_path = '';
