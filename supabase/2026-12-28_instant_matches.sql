-- Instant matches: results, status and daily limits for creator_requests.
alter table public.creator_requests
  add column if not exists token uuid not null default gen_random_uuid(),
  add column if not exists status text not null default 'new',
  add column if not exists wants_full boolean not null default false,
  add column if not exists ip_hash text,
  add column if not exists result jsonb;
create unique index if not exists creator_requests_token_idx on public.creator_requests (token);
create index if not exists creator_requests_created_idx on public.creator_requests (created_at);

-- One place decides whether a search may run, so two requests at once cannot both slip past a limit.
create or replace function public.reserve_match(p_url text, p_audience text, p_email text, p_ip text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  day_start timestamptz := date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles';
  old jsonb; r public.creator_requests;
begin
  perform pg_advisory_xact_lock(20261228);
  -- YouTube data may be kept for 30 days at most
  update public.creator_requests set result = null where result is not null and created_at < now() - interval '29 days';
  if (select count(*) from public.creator_requests where ip_hash = p_ip and created_at >= day_start) >= 5
     or (select count(*) from public.creator_requests where email = p_email and created_at >= day_start) >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'person_limit');
  end if;
  select result into old from public.creator_requests
    where app_url = p_url and audience = p_audience and status = 'done' and result is not null and created_at > now() - interval '1 day'
    order by created_at desc limit 1;
  if old is null and (select count(*) from public.creator_requests where status in ('running','done','failed','none') and ip_hash is not null and created_at >= day_start) >= 30 then
    insert into public.creator_requests (app_url, audience, email, ip_hash, status) values (p_url, p_audience, p_email, p_ip, 'waiting') returning * into r;
    return jsonb_build_object('ok', false, 'reason', 'day_limit');
  end if;
  insert into public.creator_requests (app_url, audience, email, ip_hash, status, result)
    values (p_url, p_audience, p_email, p_ip, case when old is null then 'running' else 'done' end, old) returning * into r;
  return jsonb_build_object('ok', true, 'id', r.id, 'token', r.token, 'result', old);
end $$;
revoke all on function public.reserve_match(text, text, text, text) from public, anon, authenticated;
grant execute on function public.reserve_match(text, text, text, text) to service_role;
