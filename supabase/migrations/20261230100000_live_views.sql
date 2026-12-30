-- Read-only pages of the saved workspace for the Supabase Table Editor.
-- The account server keeps every record in sphere_workspace.payload. These views
-- read it directly, so they are always current and hold no second copy.
-- Password hashes and recovery-code hashes are never exposed.
-- The view owner is the invoker: website visitors cannot read any of them.

create view public.live_client_logins with (security_invoker = true) as
with records as (
  select x.r, x.r->>'kind' as kind, x.r->>'id' as id
  from public.sphere_workspace w
  cross join lateral jsonb_array_elements(w.payload->'db'->'rows') as x(r)
),
logins as (
  select a.key as id, a.value as login, a.value->>'member' as member,
    coalesce(a.value->>'org', w.payload->'db'->'clientOrgs'->>a.key) as org
  from public.sphere_workspace w
  cross join lateral jsonb_each(w.payload->'users') a
  where a.value->>'account' = 'Client'
)
select
  coalesce(m.r->>'Email', l.login->>'email', l.login->>'gmail', c.r->>'Email') as login_email,
  l.id as client_id,
  case when l.member is null then 'Owner' else 'Team login' end as login_type,
  coalesce(m.r->>'name', c.r->>'Contact') as person,
  c.r->>'name' as company,
  case when c.id is null then 'Not finished' else 'Completed' end as registration,
  case when l.login->>'disabled' = 'true' or m.r->>'status' = 'Suspended'
    then 'Suspended' else 'Active' end as access
from logins l
left join records c on c.kind = 'Organisation' and c.id = l.org
left join records m on m.kind = 'Member' and m.id = l.member;

create view public.live_unfinished_registrations with (security_invoker = true) as
select w.payload->'users'->g.key->>'email' as login_email, g.key as client_id,
  (g.value->>'step')::int + 1 as reached_step,
  g.value->'profile'->>'name' as company_name, g.value->'profile'->>'Contact' as contact_person,
  g.value->'profile'->>'Mobile' as mobile_number, g.value->'profile'->>'Email' as business_email,
  g.value->'profile'->>'City' as city, g.value->'profile' as profile, g.value->'answers' as answers,
  g.value->'departments' as departments, g.value->'chairs' as chairs, g.value->'team' as team
from public.sphere_workspace w
cross join lateral jsonb_each(w.payload->'registrations') g;

create view public.live_business_answers with (security_invoker = true) as
select c.name as company, x.r->>'Section' as section, a.key as question, a.value as answer
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
cross join lateral jsonb_each_text(x.r) a
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'KYO' and a.key not in ('id', 'org', 'kind', 'name', 'Section')
order by x.n;

create view public.live_companies with (security_invoker = true) as
select x.r->>'name' as company_name,
  x.r->>'Email' as email,
  x.r->>'Contact' as contact_person,
  x.r->>'Designation' as designation,
  x.r->>'Mobile' as mobile_number,
  x.r->>'Type' as organisation_type,
  x.r->>'Industry' as industry,
  x.r->>'Activity' as business_activity,
  x.r->>'Size' as organisation_size,
  x.r->>'City' as city,
  x.r->>'State' as state,
  x.r->>'Country' as country,
  x.r->>'Website' as website,
  x.r->>'Membership' as membership,
  (
    select p->>'name' from jsonb_array_elements(w.payload->'db'->'rows') p
    where p->>'kind' = 'Plan' and (p->>'id' = x.r->>'Plan' or p->>'name' = x.r->>'Plan') limit 1
  ) as plan,
  x.r->>'status' as verification,
  x.r->>'Acceptance' as accepted_on,
  x.r->>'Renewal' as renewal_date,
  x.r->>'Remarks' as remarks,
  x.r->>'id' as company_id
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
where x.r->>'kind' = 'Organisation'
order by x.n;

create view public.live_team_members with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as name,
  x.r->>'Email' as email,
  x.r->>'Role' as role,
  x.r->>'status' as access,
  x.r->>'Login' as client_id
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Member'
order by x.n;

create view public.live_departments with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as department,
  x.r->>'Lead' as lead,
  x.r->>'Description' as description
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Department'
order by x.n;

create view public.live_chairs with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as chair,
  x.r->>'Department' as department,
  x.r->>'Model' as model,
  x.r->>'Description' as description,
  x.r->>'Responsibilities' as responsibilities,
  x.r->>'Knowledge' as knowledge,
  x.r->>'Skills' as skills,
  x.r->>'Years' as years,
  x.r->>'Qualifications' as qualifications,
  x.r->>'Outputs' as outputs,
  x.r->>'Location' as location,
  x.r->>'Arrangement' as arrangement,
  x.r->>'Workload' as workload,
  x.r->>'Peak' as peak,
  x.r->>'Duration' as duration,
  x.r->>'Capacity' as capacity,
  x.r->>'Additional' as additional,
  x.r->>'Backup' as backup,
  x.r->>'Software' as software,
  x.r->>'Quality' as quality,
  x.r->>'Reporting' as reporting
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Chair'
order by x.n;

create view public.live_requirements with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as role,
  x.r->>'Department' as department,
  x.r->>'Quantity' as quantity,
  x.r->>'Type' as engagement_type,
  x.r->>'status' as status,
  x.r->>'Skills' as skills,
  x.r->>'Preferred' as preferred_skills,
  x.r->>'Qualifications' as qualifications,
  x.r->>'Years' as years,
  x.r->>'Location' as location,
  x.r->>'Employment' as employment,
  x.r->>'Mode' as work_mode,
  x.r->>'Hours' as hours,
  x.r->>'Start' as start_date,
  x.r->>'Duration' as duration,
  x.r->>'Budget' as budget,
  x.r->>'Priority' as priority,
  x.r->>'Description' as description,
  x.r->>'Responsibilities' as responsibilities,
  x.r->>'Outputs' as outputs,
  x.r->>'Notes' as notes,
  x.r->>'id' as record_id
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Requirement'
order by x.n;

create view public.live_service_requests with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as service,
  x.r->>'status' as status,
  x.r->>'Notes' as notes,
  x.r->>'id' as record_id
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Service'
order by x.n;

create view public.live_health_reports with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as report,
  x.r->>'Month' as month,
  x.r->>'status' as status,
  x.r->>'Sales' as sales,
  x.r->>'Revenue' as revenue,
  x.r->>'Cash flow' as cash_flow,
  x.r->>'Receivables' as receivables,
  x.r->>'Staff availability' as staff_availability,
  x.r->>'Retention' as retention,
  x.r->>'Skills coverage' as skills_coverage,
  x.r->>'Efficiency' as efficiency,
  x.r->>'Work completion' as work_completion,
  x.r->>'Customer satisfaction' as customer_satisfaction,
  x.r->>'Compliance' as compliance,
  x.r->>'Technology' as technology,
  x.r->>'Growth prospects' as growth_prospects,
  x.r->>'Risk controls' as risk_controls,
  x.r->>'Review' as review
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Health'
order by x.n;

create view public.live_swot with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as description,
  x.r->>'Category' as category,
  x.r->>'Quarter' as quarter,
  x.r->>'Unit' as business_unit,
  x.r->>'Priority' as priority,
  x.r->>'Impact' as impact,
  x.r->>'Action' as suggested_action,
  x.r->>'Owner' as owner,
  x.r->>'Target' as target_date,
  x.r->>'Progress' as progress
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'SWOT'
order by x.n;

create view public.live_enquiries with (security_invoker = true) as
select x.r->>'name' as name,
  x.r->>'Email' as email,
  x.r->>'Notes' as message,
  x.r->>'status' as status,
  x.r->>'id' as record_id
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
where x.r->>'kind' = 'Enquiry'
order by x.n;

create view public.live_activity with (security_invoker = true) as
select c.name as company,
  x.r->>'name' as activity,
  x.r->>'Actor' as done_by,
  x.r->>'When' as date_and_time
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' = 'Activity'
order by x.n;

-- Tasks, candidates, recommendations, engagements, referrals and settings.
create view public.live_other_records with (security_invoker = true) as
select c.name as company, x.r->>'kind' as record_type, x.r->>'name' as name, x.r->>'status' as status,
  x.r - array['id', 'org', 'kind', 'name', 'status'] as details, x.r->>'id' as record_id
from public.sphere_workspace w
cross join lateral jsonb_array_elements(w.payload->'db'->'rows') with ordinality as x(r, n)
left join lateral (
  select o->>'name' as name from jsonb_array_elements(w.payload->'db'->'rows') o
  where o->>'kind' = 'Organisation' and o->>'id' = x.r->>'org' limit 1
) c on true
where x.r->>'kind' not in ('Organisation', 'Member', 'Department', 'Chair', 'Requirement', 'Service', 'Health', 'SWOT', 'Enquiry', 'Activity', 'KYO', 'Plan', 'Template', 'Function', 'Challenge', 'Offering')
order by x.n;

revoke all on public.live_client_logins, public.live_unfinished_registrations, public.live_business_answers, public.live_other_records, public.live_companies, public.live_team_members, public.live_departments, public.live_chairs, public.live_requirements, public.live_service_requests, public.live_health_reports, public.live_swot, public.live_enquiries, public.live_activity
from public, anon, authenticated;
