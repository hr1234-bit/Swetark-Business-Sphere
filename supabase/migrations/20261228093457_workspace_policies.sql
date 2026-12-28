-- Make the default denial explicit for every browser role.
create policy server_only on public.sphere_workspace as restrictive for all to anon, authenticated using(false) with check(false);
create policy server_only on public.sphere_sessions as restrictive for all to anon, authenticated using(false) with check(false);
create policy server_only on public.sphere_limits as restrictive for all to anon, authenticated using(false) with check(false);

alter policy permitted on public.catalogue using ((select auth.uid()) is not null);
alter policy permitted on public.pain_solutions using ((select auth.uid()) is not null);
do $$
declare t text;
begin
  foreach t in array array['departments','kyo_answers','monthly_business_health_reports','organisation_chairs','swot_items'] loop
    execute format('drop policy contribute on public.%I', t);
    execute format('create policy add_record on public.%I for insert to authenticated with check (bs_private.belongs(org_id))', t);
    execute format('create policy edit_record on public.%I for update to authenticated using (bs_private.belongs(org_id)) with check (bs_private.belongs(org_id))', t);
  end loop;
end $$;

create index activity_actor on public.activity_logs(actor);
create index matches_professional on public.candidate_matches(professional);
create index events_by_org on public.integration_events(org_id);
create index kyo_question on public.kyo_answers(question);
create index chairs_by_department on public.organisation_chairs(org_id,department);
create index memberships_by_plan on public.organisation_memberships(plan);
create index pain_solution on public.pain_solutions(solution);
create index engagement_recommendation on public.professional_engagements(org_id,requirement,professional);
create index requirements_by_chair on public.professional_requirements(org_id,chair);
create index requests_by_service on public.service_requests(service);
create index referrals_by_requirement on public.start_referrals(org_id,requirement);
