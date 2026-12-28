-- Only the API server is allowed to use these tables. Keep existing workspace
-- validations and commit a whole revision or none of it.
create table public.sphere_workspace (
  singleton boolean primary key default true check (singleton),
  revision bigint not null default 0,
  payload jsonb,
  updated_at timestamptz not null default now()
);
insert into public.sphere_workspace (singleton) values (true);
create table public.sphere_sessions (
  digest text primary key,
  login_id text not null,
  expires_at timestamptz not null,
  credential_tag text not null
);
create index sphere_sessions_login on public.sphere_sessions(login_id);
create index sphere_sessions_expiry on public.sphere_sessions(expires_at);
create table public.sphere_limits (
  bucket text primary key,
  started timestamptz not null,
  hits int not null
);
alter table public.sphere_workspace enable row level security;
alter table public.sphere_sessions enable row level security;
alter table public.sphere_limits enable row level security;
revoke all on public.sphere_workspace, public.sphere_sessions, public.sphere_limits from public, anon, authenticated;
grant select,update on public.sphere_workspace to service_role;
grant select,insert,delete on public.sphere_sessions to service_role;
grant select,insert,update,delete on public.sphere_limits to service_role;

create function public.sphere_runtime(op text, args jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare answer jsonb;
begin
  case op
  when 'read' then
    select payload into answer from public.sphere_workspace where singleton;
  when 'commit' then
    update public.sphere_workspace set payload=args,revision=revision+1,updated_at=now()
      where singleton and revision=(args->>'rev')::bigint-1;
    answer := to_jsonb(found);
  when 'session' then
    select to_jsonb(s) into answer from public.sphere_sessions s
      where digest=args->>'digest' and expires_at>now();
  when 'open' then
    delete from public.sphere_sessions where digest=args->>'previous' or expires_at<=now();
    insert into public.sphere_sessions (digest,login_id,expires_at,credential_tag)
      values (args->>'digest',args->>'loginId',(args->>'expires')::timestamptz,args->>'tag');
    answer := 'true';
  when 'close' then
    delete from public.sphere_sessions where digest=args->>'digest';
    answer := 'true';
  when 'revoke' then
    delete from public.sphere_sessions where login_id=args->>'loginId';
    answer := 'true';
  when 'limit' then
    delete from public.sphere_limits where started < now() - interval '1 minute';
    insert into public.sphere_limits as l (bucket,started,hits)
      values (args->>'bucket',now(),1)
      on conflict (bucket) do update set hits=l.hits+1
      returning to_jsonb(hits > (args->>'max')::int) into answer;
  else raise exception 'Unknown operation';
  end case;
  return coalesce(answer,'null'::jsonb);
end;
$$;
revoke execute on function public.sphere_runtime(text,jsonb) from public, anon, authenticated;
grant execute on function public.sphere_runtime(text,jsonb) to service_role;
