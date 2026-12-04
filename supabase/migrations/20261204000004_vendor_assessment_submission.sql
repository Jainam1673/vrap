-- Allow the assigned vendor representative to submit a DRAFT assessment.
-- The existing assessment_update policy only covers staff; without this policy
-- a representative could never move their own assessment to vendor_complete.
-- Scope is narrow: assigned vendor, draft row, and the guard trigger below
-- permits only the status/submitted_at/updated_at fields to change.

create policy assessment_vendor_submit on public.assessment
  for update to authenticated
  using (
    public.vrap_current_role() = 'vendor_representative'
    and public.vrap_assigned_vendor(vendor_id)
    and status = 'draft'
  )
  with check (
    public.vrap_current_role() = 'vendor_representative'
    and public.vrap_assigned_vendor(vendor_id)
    and status in ('draft', 'vendor_complete')
  );

create or replace function public.vrap_guard_assessment_vendor_submit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- IS DISTINCT FROM is required: auth.uid() is NULL for trusted server-side
  -- maintenance, and NULL <> 'vendor_representative' would be NULL (false).
  if public.vrap_current_role() is distinct from 'vendor_representative' then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.vendor_id is distinct from old.vendor_id
     or new.template_id is distinct from old.template_id
     or new.version is distinct from old.version
     or new.reviewer_rationale is distinct from old.reviewer_rationale
     or new.recommendation is distinct from old.recommendation
     or new.recommendation_by is distinct from old.recommendation_by
     or new.decision is distinct from old.decision
     or new.decision_rationale is distinct from old.decision_rationale
     or new.decision_by is distinct from old.decision_by
     or new.decision_at is distinct from old.decision_at
     or new.reassessment_horizon_days is distinct from old.reassessment_horizon_days
     or new.due_date is distinct from old.due_date
     or new.created_at is distinct from old.created_at then
    raise exception 'representatives may only submit the assessment status';
  end if;

  if not (old.status = 'draft' and new.status = 'vendor_complete')
     and new.status is distinct from old.status then
    raise exception 'representatives may only move a draft assessment to vendor_complete';
  end if;

  if old.status = 'decision' or old.status = 'in_review' then
    raise exception 'submitted or reviewed assessments are immutable to representatives';
  end if;

  return new;
end;
$$;

revoke all on function public.vrap_guard_assessment_vendor_submit() from public, anon, authenticated;

create trigger assessment_vendor_submit_guard
  before update on public.assessment
  for each row execute function public.vrap_guard_assessment_vendor_submit();
