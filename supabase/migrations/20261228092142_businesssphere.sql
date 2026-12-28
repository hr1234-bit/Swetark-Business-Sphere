begin;
create schema bs_private;
revoke all on schema bs_private from public;
grant usage on schema bs_private to authenticated;
create table bs_private.staff (
 user_id uuid primary key references auth.users on delete cascade,
 role text not null check(role in ('admin','super'))
);
create table organisations (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 200),
 verification text not null default 'pending' check(verification in ('pending','verified','changes')),
 profile jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create table organisation_members (
 org_id uuid references organisations on delete cascade,
 user_id uuid references auth.users on delete cascade,
 role text not null check(role in ('admin','member')),
 primary key(org_id,user_id)
);
create index members_by_user on organisation_members(user_id,org_id);
alter table bs_private.staff enable row level security;
alter table organisation_members enable row level security;
revoke all on bs_private.staff,organisation_members from public,anon,authenticated;
grant select on bs_private.staff,organisation_members to authenticated;
create policy self on bs_private.staff for select to authenticated using(user_id=(select auth.uid()));
create function bs_private.staff_access(super_only boolean default false) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select from bs_private.staff where user_id=auth.uid() and (not super_only or role='super'))
$$;
create policy roster on organisation_members for select to authenticated using(user_id=(select auth.uid()) or bs_private.staff_access());
create function bs_private.belongs(tenant uuid, admin_only boolean default false) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select from public.organisation_members where user_id=auth.uid() and org_id=tenant and (not admin_only or role='admin'))
$$;
revoke execute on all functions in schema bs_private from public;
grant execute on all functions in schema bs_private to authenticated;
alter table organisations enable row level security;
revoke all on organisations from public,anon,authenticated;
grant select,update(profile) on organisations to authenticated;
create policy tenant_read on organisations for select to authenticated using(bs_private.belongs(id) or bs_private.staff_access());
create policy edit_profile on organisations for update to authenticated using(bs_private.belongs(id,true)) with check(bs_private.belongs(id,true));

create table catalogue (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('plan','question','chair','service','pain','department')),
 name text not null, details jsonb not null default '{}', unique(kind,name)
);
create table pain_solutions (
 pain uuid references catalogue, solution uuid references catalogue, primary key(pain,solution)
);
create table professional_profiles (
 id uuid primary key default gen_random_uuid(), alias text not null, skills text[] not null,
 details jsonb not null default '{}', available boolean not null default false
);
create table organisation_memberships (
 org_id uuid primary key references organisations, plan uuid not null references catalogue,
 renewal date, status text not null default 'pending'
);
create table kyo_answers (
 org_id uuid references organisations, question uuid references catalogue,
 answer jsonb not null, primary key(org_id,question)
);
create table departments (
 org_id uuid references organisations, id uuid default gen_random_uuid(),
 name text not null, primary key(org_id,id),unique(org_id,name)
);
create table organisation_chairs (
 org_id uuid references organisations,id uuid default gen_random_uuid(),
 department uuid not null, name text not null, specification jsonb not null,
 primary key(org_id,id),foreign key(org_id,department) references departments
);
create table professional_requirements (
 org_id uuid references organisations,id uuid default gen_random_uuid(), chair uuid,
 title text not null check(length(trim(title)) between 1 and 200),
 quantity int not null check(quantity between 1 and 10000),skills text[] not null,
 details jsonb not null default '{}',status text not null default 'draft' check(status in
 ('draft','submitted','review','matching','recommended','selection','approved','active','completed','closed','withdrawn','cancelled')),
 created_at timestamptz not null default now(),
 primary key(org_id,id),foreign key(org_id,chair) references organisation_chairs
);
create index review_queue on professional_requirements(status,created_at);
create table candidate_matches (
 org_id uuid not null, requirement uuid not null, professional uuid references professional_profiles,
 explanation jsonb not null, primary key(org_id,requirement,professional),
 foreign key(org_id,requirement) references professional_requirements
);
create table candidate_recommendations (
 org_id uuid not null, requirement uuid not null, professional uuid not null,
 approved_summary jsonb not null, consent_until timestamptz not null, revoked boolean not null default false,
 primary key(org_id,requirement,professional),
 foreign key(org_id,requirement,professional) references candidate_matches
);
create table start_referrals (
 org_id uuid, id uuid default gen_random_uuid(), requirement uuid not null, gaps text not null,
 training jsonb not null default '{}',stage text not null,
 primary key(org_id,id),foreign key(org_id,requirement) references professional_requirements
);
create table professional_engagements (
 org_id uuid,id uuid default gen_random_uuid(),requirement uuid not null,professional uuid not null,
 status text not null,primary key(org_id,id),
 foreign key(org_id,requirement,professional) references candidate_recommendations
);
create table service_requests (
 org_id uuid references organisations,id uuid default gen_random_uuid(),
 service uuid not null references catalogue,brief text not null,status text not null default 'submitted',primary key(org_id,id)
);
create table monthly_business_health_reports (
 org_id uuid references organisations,month date check(extract(day from month)=1),
 responses jsonb not null,primary key(org_id,month)
);
create table swot_items (
 org_id uuid references organisations,id uuid default gen_random_uuid(),quarter text not null check(quarter ~ '^[0-9]{4}-Q[1-4]$'),
 category text not null check(category in ('strength','weakness','opportunity','threat')),
 unit text not null,description text not null,action jsonb not null default '{}',primary key(org_id,id)
);
create index swot_period on swot_items(org_id,quarter);
create table activity_logs (
 id bigint generated always as identity primary key,org_id uuid references organisations,
 actor uuid references auth.users, event text not null,created_at timestamptz not null default now()
);
create index activity_by_org on activity_logs(org_id,created_at desc);
create table integration_events (
 id uuid primary key default gen_random_uuid(),org_id uuid references organisations,
 programme text not null, state text not null,created_at timestamptz not null default now()
);
-- Trusted provisioning and workflow transitions require a separately authorised server.
-- End users cannot write role assignments, audit history, approvals or consent.
do $$
declare t text; predicate text;
begin
 foreach t in array array['catalogue','pain_solutions','professional_profiles','organisation_memberships',
 'kyo_answers','departments','organisation_chairs','professional_requirements','candidate_matches',
 'candidate_recommendations','start_referrals','professional_engagements','service_requests',
 'monthly_business_health_reports','swot_items','activity_logs','integration_events'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public,anon,authenticated',t);
 execute format('grant select on %I to authenticated',t);
 predicate:=case
 when t in ('catalogue','pain_solutions') then 'auth.uid() is not null'
 when t in ('professional_profiles','candidate_matches') then 'bs_private.staff_access()'
 when t in ('activity_logs','integration_events') then 'bs_private.staff_access(true)'
 when t='candidate_recommendations' then 'bs_private.staff_access() or (bs_private.belongs(org_id) and not revoked and consent_until>now())'
 else 'bs_private.staff_access() or bs_private.belongs(org_id)' end;
 execute format('create policy permitted on %I for select to authenticated using (%s)',t,predicate);
 if t in ('kyo_answers','departments','organisation_chairs','monthly_business_health_reports','swot_items') then
 execute format('grant insert,update on %I to authenticated',t);
 execute format('create policy contribute on %I for all to authenticated using (bs_private.belongs(org_id)) with check (bs_private.belongs(org_id))',t);
 end if;
 end loop;
end $$;
grant insert on professional_requirements,service_requests to authenticated;
create policy submit on professional_requirements for insert to authenticated with check(bs_private.belongs(org_id) and status in ('draft','submitted'));
create policy request on service_requests for insert to authenticated with check(bs_private.belongs(org_id) and status='submitted');
commit;
