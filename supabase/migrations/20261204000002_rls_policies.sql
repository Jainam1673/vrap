-- VRAP authorization: trusted helper functions, RLS policies, explicit grants.
--
-- Default deny: anon receives NO grants and NO policies on any VRAP table.
-- authenticated receives only the minimum table privileges below, further
-- constrained by row-level policies. service_role is deliberately not used here.
--
-- RECURSION SAFETY:
--   vrap_current_role()/vrap_is_admin()/... read public.user_profile, and
--   vrap_assigned_vendor() reads public.user_vendor_assignment. Those tables have
--   policies that call these helpers. This is safe because every helper is
--   SECURITY DEFINER with a fixed search_path and is owned by the migration role
--   (postgres), which owns the tables and therefore bypasses their RLS. The
--   inner lookups are never re-checked against policies, so no policy cycle
--   exists. Do not convert these helpers to SECURITY INVOKER.
--
-- Roles are DB-backed (user_profile.role). A role string from a browser/JWT
-- app_metadata is never trusted as authorization.

-- ---------------------------------------------------------------------------
-- Helper functions (trusted, security definer, fixed search_path)
-- ---------------------------------------------------------------------------

create or replace function public.vrap_current_role()
returns public.vrap_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.role
  from public.user_profile p
  where p.id = auth.uid()
    and p.active = true
  limit 1;
$$;

create or replace function public.vrap_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.vrap_current_role() = 'administrator'::public.vrap_role, false);
$$;

create or replace function public.vrap_is_reviewer()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.vrap_current_role() = 'reviewer'::public.vrap_role, false);
$$;

create or replace function public.vrap_is_approver()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.vrap_current_role() = 'approver'::public.vrap_role, false);
$$;

-- Convenience: internal staff (administrator, reviewer, approver).
create or replace function public.vrap_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.vrap_is_admin() or public.vrap_is_reviewer() or public.vrap_is_approver();
$$;

-- True when the current authenticated user is an active, assigned representative
-- of the given vendor. Assignment is trusted DB state, never a browser value.
create or replace function public.vrap_assigned_vendor(p_vendor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_vendor_assignment a
    join public.user_profile p on p.id = a.user_id
    where a.user_id = auth.uid()
      and a.vendor_id = p_vendor_id
      and p.active = true
  );
$$;

-- Vendor lookup helpers keep policies on linked tables short and avoid nested
-- RLS subqueries. They read only, and no policy on assessment/evidence calls them.
create or replace function public.vrap_assessment_vendor(p_assessment_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.vendor_id from public.assessment a where a.id = p_assessment_id limit 1;
$$;

create or replace function public.vrap_evidence_vendor(p_evidence_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.vendor_id from public.evidence e where e.id = p_evidence_id limit 1;
$$;

-- Functions are executable only by authenticated users, never by anon/PUBLIC.
revoke all on function public.vrap_current_role() from public, anon;
revoke all on function public.vrap_is_admin() from public, anon;
revoke all on function public.vrap_is_reviewer() from public, anon;
revoke all on function public.vrap_is_approver() from public, anon;
revoke all on function public.vrap_is_staff() from public, anon;
revoke all on function public.vrap_assigned_vendor(uuid) from public, anon;
revoke all on function public.vrap_assessment_vendor(uuid) from public, anon;
revoke all on function public.vrap_evidence_vendor(uuid) from public, anon;

grant execute on function public.vrap_current_role() to authenticated;
grant execute on function public.vrap_is_admin() to authenticated;
grant execute on function public.vrap_is_reviewer() to authenticated;
grant execute on function public.vrap_is_approver() to authenticated;
grant execute on function public.vrap_is_staff() to authenticated;
grant execute on function public.vrap_assigned_vendor(uuid) to authenticated;
grant execute on function public.vrap_assessment_vendor(uuid) to authenticated;
grant execute on function public.vrap_evidence_vendor(uuid) to authenticated;

-- Trigger functions are internal only.
revoke all on function public.vrap_touch_updated_at() from public, anon, authenticated;
revoke all on function public.vrap_set_response_audit() from public, anon, authenticated;
revoke all on function public.vrap_guard_user_profile() from public, anon, authenticated;
revoke all on function public.vrap_guard_assessment_update() from public, anon, authenticated;
revoke all on function public.vrap_guard_response_alignment() from public, anon, authenticated;
revoke all on function public.vrap_guard_response_evidence_alignment() from public, anon, authenticated;
revoke all on function public.vrap_guard_evidence_write() from public, anon, authenticated;
revoke all on function public.vrap_guard_remediation_action_update() from public, anon, authenticated;
revoke all on function public.vrap_guard_exception_update() from public, anon, authenticated;
revoke all on function public.vrap_guard_reassessment_trigger() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Explicit grants: revoke everything, then add the minimum
-- ---------------------------------------------------------------------------

revoke all on table public.vendor                    from anon, authenticated;
revoke all on table public.business_service          from anon, authenticated;
revoke all on table public.user_profile              from anon, authenticated;
revoke all on table public.user_vendor_assignment    from anon, authenticated;
revoke all on table public.vendor_service_dependency from anon, authenticated;
revoke all on table public.questionnaire_template    from anon, authenticated;
revoke all on table public.question                  from anon, authenticated;
revoke all on table public.assessment                from anon, authenticated;
revoke all on table public.response                  from anon, authenticated;
revoke all on table public.evidence                  from anon, authenticated;
revoke all on table public.response_evidence         from anon, authenticated;
revoke all on table public.risk_score_record         from anon, authenticated;
revoke all on table public.resilience_record         from anon, authenticated;
revoke all on table public.finding                   from anon, authenticated;
revoke all on table public.remediation_action        from anon, authenticated;
revoke all on table public.risk_exception            from anon, authenticated;
revoke all on table public.reassessment_trigger      from anon, authenticated;
revoke all on table public.audit_event               from anon, authenticated;

-- Reference/catalogue data: readable by every signed-in user.
grant select on public.business_service        to authenticated;
grant select on public.questionnaire_template  to authenticated;
grant select on public.question                to authenticated;

-- Vendor register and service map: staff maintain, representatives read assigned.
grant select, insert, update, delete on public.vendor                    to authenticated;
grant insert, update, delete on public.business_service                  to authenticated;
grant select, insert, update, delete on public.user_profile              to authenticated;
grant select, insert, update, delete on public.user_vendor_assignment    to authenticated;
grant select, insert, update, delete on public.vendor_service_dependency to authenticated;

-- Assessment lifecycle.
grant select, insert, update, delete on public.assessment to authenticated;
grant select, insert, delete on public.response to authenticated;
-- Column-level grant: clients may only write answer/comment. updated_by/updated_at
-- are set by a BEFORE trigger, so no client privilege is needed for them.
grant update (answer, comment) on public.response to authenticated;

-- Evidence register: full UPDATE grant for staff; a guard trigger restricts
-- vendor representatives to metadata fields only.
grant select, insert, update, delete on public.evidence          to authenticated;
grant select, insert, update, delete on public.response_evidence to authenticated;
grant select, insert, update, delete on public.risk_score_record  to authenticated;
grant select, insert, update, delete on public.resilience_record  to authenticated;

-- Findings / remediation: guard trigger restricts representative updates to status.
grant select, insert, update, delete on public.finding            to authenticated;
grant select, insert, update, delete on public.remediation_action to authenticated;

-- Internal-only registers and append-only audit log.
grant select, insert, update, delete on public.risk_exception       to authenticated;
grant select, insert, delete on public.reassessment_trigger        to authenticated;
-- Deliberately NO update/delete grant on audit_event.
grant select, insert on public.audit_event to authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- user_profile -------------------------------------------------------------
create policy user_profile_select on public.user_profile
  for select to authenticated
  using (id = auth.uid() or public.vrap_is_staff());

create policy user_profile_insert on public.user_profile
  for insert to authenticated
  with check (public.vrap_is_admin());

create policy user_profile_update on public.user_profile
  for update to authenticated
  using (id = auth.uid() or public.vrap_is_admin())
  with check (id = auth.uid() or public.vrap_is_admin());

create policy user_profile_delete on public.user_profile
  for delete to authenticated
  using (public.vrap_is_admin());

-- user_vendor_assignment (administrator-only writes) ------------------------
create policy user_vendor_assignment_select on public.user_vendor_assignment
  for select to authenticated
  using (user_id = auth.uid() or public.vrap_is_staff());

create policy user_vendor_assignment_insert on public.user_vendor_assignment
  for insert to authenticated
  with check (public.vrap_is_admin());

create policy user_vendor_assignment_update on public.user_vendor_assignment
  for update to authenticated
  using (public.vrap_is_admin())
  with check (public.vrap_is_admin());

create policy user_vendor_assignment_delete on public.user_vendor_assignment
  for delete to authenticated
  using (public.vrap_is_admin());

-- vendor -------------------------------------------------------------------
create policy vendor_select on public.vendor
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(id));

create policy vendor_insert on public.vendor
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy vendor_update on public.vendor
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy vendor_delete on public.vendor
  for delete to authenticated
  using (public.vrap_is_admin());

-- business_service ---------------------------------------------------------
create policy business_service_select on public.business_service
  for select to authenticated
  using (true);

create policy business_service_insert on public.business_service
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy business_service_update on public.business_service
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy business_service_delete on public.business_service
  for delete to authenticated
  using (public.vrap_is_admin());

-- vendor_service_dependency -------------------------------------------------
create policy vendor_service_dependency_select on public.vendor_service_dependency
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy vendor_service_dependency_insert on public.vendor_service_dependency
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy vendor_service_dependency_update on public.vendor_service_dependency
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy vendor_service_dependency_delete on public.vendor_service_dependency
  for delete to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer());

-- questionnaire_template ----------------------------------------------------
create policy questionnaire_template_select on public.questionnaire_template
  for select to authenticated
  using (true);

create policy questionnaire_template_insert on public.questionnaire_template
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy questionnaire_template_update on public.questionnaire_template
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy questionnaire_template_delete on public.questionnaire_template
  for delete to authenticated
  using (public.vrap_is_admin());

-- question -----------------------------------------------------------------
create policy question_select on public.question
  for select to authenticated
  using (true);

create policy question_insert on public.question
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy question_update on public.question
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy question_delete on public.question
  for delete to authenticated
  using (public.vrap_is_admin());

-- assessment ----------------------------------------------------------------
create policy assessment_select on public.assessment
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy assessment_insert on public.assessment
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy assessment_update on public.assessment
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer() or public.vrap_is_approver())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer() or public.vrap_is_approver());

create policy assessment_delete on public.assessment
  for delete to authenticated
  using (public.vrap_is_admin());

-- response (approver is read-only; representatives may only write answer/comment)
create policy response_select on public.response
  for select to authenticated
  using (
    public.vrap_is_staff()
    or public.vrap_assigned_vendor(public.vrap_assessment_vendor(assessment_id))
  );

create policy response_insert on public.response
  for insert to authenticated
  with check (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(public.vrap_assessment_vendor(assessment_id))
      and exists (
        select 1 from public.assessment a
        where a.id = assessment_id and a.status = 'draft'
      )
    )
  );

create policy response_update on public.response
  for update to authenticated
  using (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(public.vrap_assessment_vendor(assessment_id))
    )
  )
  with check (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(public.vrap_assessment_vendor(assessment_id))
    )
  );

create policy response_delete on public.response
  for delete to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer());

-- evidence ------------------------------------------------------------------
create policy evidence_select on public.evidence
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy evidence_insert on public.evidence
  for insert to authenticated
  with check (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(vendor_id)
    )
  );

create policy evidence_update on public.evidence
  for update to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id))
  with check (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy evidence_delete on public.evidence
  for delete to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer());

-- response_evidence ---------------------------------------------------------
create policy response_evidence_select on public.response_evidence
  for select to authenticated
  using (
    public.vrap_is_staff()
    or public.vrap_assigned_vendor(public.vrap_evidence_vendor(evidence_id))
  );

create policy response_evidence_insert on public.response_evidence
  for insert to authenticated
  with check (
    public.vrap_is_staff()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(public.vrap_evidence_vendor(evidence_id))
    )
  );

create policy response_evidence_delete on public.response_evidence
  for delete to authenticated
  using (
    public.vrap_is_staff()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(public.vrap_evidence_vendor(evidence_id))
    )
  );

-- risk_score_record ---------------------------------------------------------
create policy risk_score_record_select on public.risk_score_record
  for select to authenticated
  using (
    public.vrap_is_staff()
    or public.vrap_assigned_vendor(public.vrap_assessment_vendor(assessment_id))
  );

create policy risk_score_record_insert on public.risk_score_record
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy risk_score_record_update on public.risk_score_record
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy risk_score_record_delete on public.risk_score_record
  for delete to authenticated
  using (public.vrap_is_admin());

-- resilience_record ---------------------------------------------------------
create policy resilience_record_select on public.resilience_record
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy resilience_record_insert on public.resilience_record
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy resilience_record_update on public.resilience_record
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy resilience_record_delete on public.resilience_record
  for delete to authenticated
  using (public.vrap_is_admin());

-- finding -------------------------------------------------------------------
create policy finding_select on public.finding
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy finding_insert on public.finding
  for insert to authenticated
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy finding_update on public.finding
  for update to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer())
  with check (public.vrap_is_admin() or public.vrap_is_reviewer());

create policy finding_delete on public.finding
  for delete to authenticated
  using (public.vrap_is_admin());

-- remediation_action --------------------------------------------------------
create policy remediation_action_select on public.remediation_action
  for select to authenticated
  using (public.vrap_is_staff() or public.vrap_assigned_vendor(vendor_id));

create policy remediation_action_insert on public.remediation_action
  for insert to authenticated
  with check (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(vendor_id)
      and owner_user_id = auth.uid()
    )
  );

create policy remediation_action_update on public.remediation_action
  for update to authenticated
  using (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(vendor_id)
      and owner_user_id = auth.uid()
    )
  )
  with check (
    public.vrap_is_admin()
    or public.vrap_is_reviewer()
    or (
      public.vrap_current_role() = 'vendor_representative'
      and public.vrap_assigned_vendor(vendor_id)
      and owner_user_id = auth.uid()
    )
  );

create policy remediation_action_delete on public.remediation_action
  for delete to authenticated
  using (public.vrap_is_admin() or public.vrap_is_reviewer());

-- risk_exception (internal only; approver decides, reviewer proposes) -------
create policy risk_exception_select on public.risk_exception
  for select to authenticated
  using (public.vrap_is_staff());

create policy risk_exception_insert on public.risk_exception
  for insert to authenticated
  with check (
    (public.vrap_is_admin() or public.vrap_is_reviewer())
    and status = 'proposed'
    and proposed_by = auth.uid()
  );

-- Field-level controls are enforced by vrap_guard_exception_update().
create policy risk_exception_update on public.risk_exception
  for update to authenticated
  using (public.vrap_is_staff())
  with check (public.vrap_is_staff());

create policy risk_exception_delete on public.risk_exception
  for delete to authenticated
  using (public.vrap_is_admin());

-- reassessment_trigger (internal only) --------------------------------------
create policy reassessment_trigger_select on public.reassessment_trigger
  for select to authenticated
  using (public.vrap_is_staff());

create policy reassessment_trigger_insert on public.reassessment_trigger
  for insert to authenticated
  with check (public.vrap_is_staff() and triggered_by = auth.uid());

create policy reassessment_trigger_delete on public.reassessment_trigger
  for delete to authenticated
  using (public.vrap_is_admin());

-- audit_event (append-only; no UPDATE/DELETE grants or policies) ------------
create policy audit_event_select on public.audit_event
  for select to authenticated
  using (public.vrap_is_staff());

-- INSERT is restricted to staff acting as themselves. There is intentionally no
-- UI/server action that lets a client write arbitrary audit metadata: trusted
-- server code must independently authorise the underlying action before calling
-- this path. No UPDATE or DELETE policy exists, and no such grant was given.
create policy audit_event_insert on public.audit_event
  for insert to authenticated
  with check (public.vrap_is_staff() and actor = auth.uid());

-- ---------------------------------------------------------------------------
-- anon: no policies and no grants on any VRAP table. All access is denied.
-- service_role: intentionally not referenced; any server-only privileged path
-- must be documented separately and never used for ordinary user CRUD.
-- ---------------------------------------------------------------------------
