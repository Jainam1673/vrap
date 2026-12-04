-- VRAP initial schema (fictional academic MVP).
--
-- Source of truth: version-controlled migrations under supabase/migrations/.
-- Apply locally first: supabase db reset / supabase db push (Bun-only workflow:
-- run Supabase CLI via `bunx supabase ...` if invoking from the repo).
--
-- Design notes:
--   * All timestamps are timestamptz (UTC-normalised) with server-side defaults.
--   * RLS is enabled on EVERY table below. Policies and grants live in
--     20261204000002_rls_policies.sql (default deny, explicit minimum grants).
--   * No service_role credentials or keys appear in this file.
--   * Evidence is METADATA ONLY. `filename_reference` is a human-readable label,
--     not an uploaded file, not a Storage object path, and not a public URL.
--   * Risk weights/bands below are ILLUSTRATIVE and pending faculty/practitioner
--     validation. They are data in `question.weight` and `risk_score_record.breakdown`,
--     never an automatic approval rule.
--   * Actor/reference columns are plain uuid documented as "references
--     user_profile.id" on purpose: demo auth users are created through Supabase
--     Auth (outside SQL), so seed data must not hard-depend on their existence.
--     Server code must populate them from auth.uid() after verifying a session.

-- No extension is required: gen_random_uuid() is built into PostgreSQL 13+
-- (the project targets PostgreSQL 15/17), and Supabase provides the auth schema.

-- ---------------------------------------------------------------------------
-- Enums (finite, documented states)
-- ---------------------------------------------------------------------------

create type public.vrap_role as enum (
  'administrator',
  'reviewer',
  'approver',
  'vendor_representative'
);

create type public.vrap_dependency_type as enum ('primary', 'partial', 'backup');

create type public.vrap_answer as enum ('yes', 'partial', 'no', 'na');

create type public.vrap_evidence_status as enum (
  'submitted',
  'verified',
  'rejected',
  'clarification'
);

create type public.vrap_continuity_plan_status as enum ('none', 'draft', 'approved');

create type public.vrap_finding_severity as enum ('low', 'medium', 'high', 'critical');

create type public.vrap_finding_status as enum ('open', 'in_progress', 'closed');

create type public.vrap_action_status as enum ('open', 'in_progress', 'done');

create type public.vrap_exception_status as enum ('proposed', 'active', 'retired');

create type public.vrap_assessment_status as enum (
  'draft',
  'in_review',
  'decision',
  'vendor_complete'
);

-- Human decision only. A score never produces this value automatically.
create type public.vrap_decision as enum (
  'approved',
  'conditional',
  'on_hold',
  'rejected'
);

-- ---------------------------------------------------------------------------
-- Core entities
-- ---------------------------------------------------------------------------

create table public.vendor (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text,
  location text,
  owner_name text,
  contact text,
  notes text,
  personal_data boolean not null default false,
  ai_use boolean not null default false,
  -- Inherent-exposure factor ratings (1-5). ILLUSTRATIVE inputs to the
  -- provisional inherent-risk model; not approved production thresholds.
  service_criticality smallint not null default 1 check (service_criticality between 1 and 5),
  data_sensitivity smallint not null default 1 check (data_sensitivity between 1 and 5),
  system_access smallint not null default 1 check (system_access between 1 and 5),
  geographic_exposure smallint not null default 1 check (geographic_exposure between 1 and 5),
  -- Documented finite set; app code must not introduce undocumented states.
  lifecycle_status text not null default 'active'
    check (lifecycle_status in ('active', 'under_review', 'on_hold', 'offboarded')),
  next_reassessment_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.vendor is
  'Fictional supplier register for the single demo workspace. Not production supplier data. '
  'Four inherent-exposure ratings are stored here (1-5). The fifth provisional factor, '
  'dependency/concentration, is DERIVED from vendor_service_dependency and has no vendor column.';
comment on column public.vendor.personal_data is
  'Screening flag only; not a privacy assessment.';
comment on column public.vendor.ai_use is
  'Screening flag only; dedicated AI governance assessment is out of MVP scope.';

create table public.business_service (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  criticality integer not null check (criticality between 1 and 5),
  description text
);

comment on column public.business_service.criticality is
  'Illustrative 1-5 rating used by the provisional inherent-risk model.';

create table public.user_profile (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.vrap_role not null default 'vendor_representative',
  display_name text not null,
  active boolean not null default true
);

comment on table public.user_profile is
  'Trusted DB-backed role store. Roles/active are never accepted from the browser; '
  'they are only changed by administrator paths enforced by RLS and a guard trigger.';

create table public.user_vendor_assignment (
  user_id uuid not null references public.user_profile (id) on delete cascade,
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  primary key (user_id, vendor_id)
);

comment on table public.user_vendor_assignment is
  'Trusted assignment of vendor representatives. Only administrators may modify it.';

create table public.vendor_service_dependency (
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  service_id uuid not null references public.business_service (id) on delete cascade,
  dependency_type public.vrap_dependency_type not null,
  concentration_pct numeric(5, 2)
    check (concentration_pct is null or (concentration_pct >= 0 and concentration_pct <= 100)),
  primary key (vendor_id, service_id)
);

comment on column public.vendor_service_dependency.concentration_pct is
  'Share of the service delivered by this vendor (0-100). NULL means unknown, not zero.';

create table public.questionnaire_template (
  id uuid primary key default gen_random_uuid(),
  version integer not null check (version >= 1),
  title text not null,
  active boolean not null default false,
  unique (title, version)
);

create table public.question (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.questionnaire_template (id) on delete cascade,
  domain text not null,
  prompt text not null,
  -- Illustrative relative weight, fraction 0..1. Weights within a template
  -- are expected to sum to 1; validation of the sum is application-level.
  weight numeric(6, 3) not null check (weight > 0 and weight <= 1),
  sort_order integer not null default 0
);

comment on column public.question.weight is
  'ILLUSTRATIVE relative question weight (0..1). Provisional; not an approved standard.';

create table public.assessment (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  template_id uuid not null references public.questionnaire_template (id) on delete restrict,
  version integer not null check (version >= 1),
  status public.vrap_assessment_status not null default 'draft',
  due_date date,
  submitted_at timestamptz,
  reviewer_rationale text,
  -- Free text human recommendation; suggested values: approve, conditional,
  -- hold, reject, reassess. Never derived from a score.
  recommendation text,
  recommendation_by uuid, -- references user_profile.id; set from verified auth.uid()
  decision public.vrap_decision,
  decision_rationale text,
  decision_by uuid, -- references user_profile.id; set from verified auth.uid()
  decision_at timestamptz,
  reassessment_horizon_days integer
    check (reassessment_horizon_days is null or reassessment_horizon_days >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vendor_id, version)
);

comment on table public.assessment is
  'Versioned assessment. Reassessment creates a NEW version; submitted/reviewed '
  'history is not silently overwritten. Decision fields are human-only.';
comment on column public.assessment.decision is
  'Human approver decision. Provisional finite set: approved, conditional, on_hold, rejected.';

create table public.response (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessment (id) on delete cascade,
  question_id uuid not null references public.question (id) on delete restrict,
  answer public.vrap_answer not null,
  comment text,
  updated_by uuid, -- references user_profile.id; set by trigger from auth.uid()
  updated_at timestamptz not null default now(),
  unique (assessment_id, question_id)
);

comment on column public.response.answer is
  'N/A is excluded/normalised by the scoring code according to a documented rule; '
  'it is never silently coerced to zero.';

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  title text not null,
  type text not null,
  -- METADATA ONLY: a reference label. No upload, no Storage object, no public URL.
  filename_reference text not null,
  owner text,
  valid_until date,
  status public.vrap_evidence_status not null default 'submitted',
  reviewer_note text,
  created_by uuid, -- references user_profile.id; set from verified auth.uid()
  created_at timestamptz not null default now()
);

comment on table public.evidence is
  'Evidence REGISTER metadata only. A filename_reference is not a safely stored file. '
  'Freshness/completeness is an assurance gap, not proof a control is absent.';
comment on column public.evidence.reviewer_note is
  'Internal reviewer rationale. Vendor representatives cannot write this column.';

create table public.response_evidence (
  response_id uuid not null references public.response (id) on delete cascade,
  evidence_id uuid not null references public.evidence (id) on delete cascade,
  primary key (response_id, evidence_id)
);

comment on table public.response_evidence is
  'Links evidence metadata to the answer(s) it supports. Trigger prevents '
  'cross-vendor links.';

create table public.risk_score_record (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessment (id) on delete cascade,
  calculation_version text not null,
  inherent_score numeric(5, 2) not null
    check (inherent_score >= 0 and inherent_score <= 100),
  inherent_band text not null,
  breakdown jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.risk_score_record is
  'ILLUSTRATIVE inherent-risk calculation only. Weights (service criticality 30%, '
  'data sensitivity 25%, system access 20%, dependency/concentration 15%, geographic '
  'exposure 10%) and band thresholds are provisional pending validation. Bands are '
  'documented/tested in app code. This record is a decision aid, never an approval. '
  'calculation_version preserves interpretation across future formula changes.';
comment on column public.risk_score_record.breakdown is
  'Explainable factor values, weights and contributions so the displayed score '
  'can be reproduced.';

create table public.resilience_record (
  vendor_id uuid primary key references public.vendor (id) on delete cascade,
  continuity_plan_status public.vrap_continuity_plan_status not null default 'none',
  last_exercise_date date,
  last_exercise_outcome text
    check (last_exercise_outcome is null
           or last_exercise_outcome in ('passed', 'partial', 'failed', 'not_tested')),
  rto_hours numeric(10, 2) check (rto_hours is null or rto_hours >= 0),
  notes text,
  readiness_status text not null default 'unknown'
    check (readiness_status in ('ready', 'partially_ready', 'not_ready', 'unknown')),
  readiness_reasons jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.resilience_record is
  'Separate from the cyber-risk score. A plan existing does NOT prove recoverability; '
  'readiness_status must be justified by readiness_reasons.';

create table public.finding (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  title text not null,
  severity public.vrap_finding_severity not null,
  description text,
  status public.vrap_finding_status not null default 'open',
  created_by uuid, -- references user_profile.id; set from verified auth.uid()
  created_at timestamptz not null default now()
);

create table public.remediation_action (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid references public.finding (id) on delete set null,
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  title text not null,
  owner_user_id uuid, -- references user_profile.id; set from verified auth.uid()
  owner_name text,
  due_date date,
  status public.vrap_action_status not null default 'open',
  created_at timestamptz not null default now()
);

comment on table public.remediation_action is
  'Owned, due-dated follow-up. Vendor representatives may only update status on '
  'actions assigned to them (owner_user_id = auth.uid()); enforced by RLS and trigger.';

create table public.risk_exception (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  title text not null,
  rationale text not null,
  compensating_controls text,
  expiry_date date not null,
  status public.vrap_exception_status not null default 'proposed',
  proposed_by uuid, -- references user_profile.id; set from verified auth.uid()
  decided_by uuid, -- references user_profile.id; set from verified auth.uid()
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (status = 'proposed' and decided_by is null and decided_at is null)
    or (status in ('active', 'retired')
        and decided_by is not null and decided_at is not null)
  )
);

comment on table public.risk_exception is
  'Time-limited human exception with rationale, compensating controls, proposer and '
  'approver. Internal record: not exposed to vendor representatives by policy.';

create table public.reassessment_trigger (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor (id) on delete cascade,
  assessment_id uuid references public.assessment (id) on delete set null,
  reason text not null,
  triggered_by uuid, -- references user_profile.id; set from verified auth.uid()
  created_at timestamptz not null default now()
);

comment on table public.reassessment_trigger is
  'Material-change/incident trigger. Creates a reason for a NEW assessment version; '
  'never silently mutates prior versions or decisions.';

create table public.audit_event (
  id bigint generated always as identity primary key,
  actor uuid, -- references user_profile.id; set from verified auth.uid()
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.audit_event is
  'Append-only sensitive-state history. No UPDATE/DELETE grants to client roles. '
  'Only trusted server-side code should insert, after independently authorising '
  'the action. Never fabricate entries.';

-- ---------------------------------------------------------------------------
-- Indexes for common query / policy patterns
-- ---------------------------------------------------------------------------

create index vendor_lifecycle_status_idx on public.vendor (lifecycle_status);
create index vendor_next_reassessment_date_idx on public.vendor (next_reassessment_date);
create index user_vendor_assignment_vendor_idx on public.user_vendor_assignment (vendor_id);
create index vendor_service_dependency_service_idx on public.vendor_service_dependency (service_id);
create index question_template_sort_idx on public.question (template_id, sort_order);
create index assessment_vendor_status_idx on public.assessment (vendor_id, status);
create index assessment_status_due_idx on public.assessment (status, due_date);
create index assessment_template_idx on public.assessment (template_id);
create index response_question_idx on public.response (question_id);
create index evidence_vendor_status_idx on public.evidence (vendor_id, status);
create index evidence_valid_until_idx on public.evidence (valid_until);
create index response_evidence_evidence_idx on public.response_evidence (evidence_id);
create index risk_score_record_assessment_idx on public.risk_score_record (assessment_id);
create index resilience_record_readiness_idx on public.resilience_record (readiness_status);
create index finding_vendor_status_idx on public.finding (vendor_id, status);
create index finding_severity_idx on public.finding (severity);
create index remediation_action_vendor_status_idx on public.remediation_action (vendor_id, status);
create index remediation_action_owner_idx on public.remediation_action (owner_user_id);
create index remediation_action_due_idx on public.remediation_action (due_date);
create index remediation_action_finding_idx on public.remediation_action (finding_id);
create index risk_exception_vendor_status_idx on public.risk_exception (vendor_id, status);
create index risk_exception_expiry_idx on public.risk_exception (expiry_date);
create index reassessment_trigger_vendor_idx on public.reassessment_trigger (vendor_id);
create index reassessment_trigger_assessment_idx on public.reassessment_trigger (assessment_id);
create index audit_event_entity_idx on public.audit_event (entity_type, entity_id);
create index audit_event_actor_idx on public.audit_event (actor);
create index audit_event_created_idx on public.audit_event (created_at desc);

-- ---------------------------------------------------------------------------
-- Integrity / audit triggers (server-side, never client-controlled)
--
-- These plpgsql bodies reference helpers created in migration 000002. plpgsql
-- resolves function calls at execution time, so creation order is safe.
-- ---------------------------------------------------------------------------

create or replace function public.vrap_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger vendor_touch_updated_at
  before update on public.vendor
  for each row execute function public.vrap_touch_updated_at();

create trigger assessment_touch_updated_at
  before update on public.assessment
  for each row execute function public.vrap_touch_updated_at();

create trigger resilience_touch_updated_at
  before update on public.resilience_record
  for each row execute function public.vrap_touch_updated_at();

-- Response audit columns are always set server-side, not accepted from the client.
create or replace function public.vrap_set_response_audit()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

create trigger response_set_audit
  before insert or update on public.response
  for each row execute function public.vrap_set_response_audit();

-- Roles and active flags are trusted DB state: only an administrator may change them.
create or replace function public.vrap_guard_user_profile()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (new.role is distinct from old.role or new.active is distinct from old.active)
     and not public.vrap_is_admin() then
    raise exception 'only an administrator may change role or active status';
  end if;
  return new;
end;
$$;

create trigger user_profile_guard
  before update on public.user_profile
  for each row execute function public.vrap_guard_user_profile();

-- Assessment identity/version is immutable; decision fields are approver/admin-only.
create or replace function public.vrap_guard_assessment_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.id is distinct from old.id
     or new.vendor_id is distinct from old.vendor_id
     or new.template_id is distinct from old.template_id
     or new.version is distinct from old.version then
    raise exception 'assessment identity, vendor, template and version are immutable';
  end if;

  if public.vrap_current_role() is not null
     and not (public.vrap_is_admin() or public.vrap_is_approver()) then
    if new.decision is distinct from old.decision
       or new.decision_rationale is distinct from old.decision_rationale
       or new.decision_by is distinct from old.decision_by
       or new.decision_at is distinct from old.decision_at then
      raise exception 'only an approver or administrator may record a decision';
    end if;
  end if;

  return new;
end;
$$;

create trigger assessment_guard
  before update on public.assessment
  for each row execute function public.vrap_guard_assessment_update();

-- A response's question must belong to the assessment's template.
create or replace function public.vrap_guard_response_alignment()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_template_id uuid;
begin
  select a.template_id into v_template_id
  from public.assessment a where a.id = new.assessment_id;

  if not exists (
    select 1 from public.question q
    where q.id = new.question_id and q.template_id = v_template_id
  ) then
    raise exception 'question does not belong to the assessment template';
  end if;
  return new;
end;
$$;

create trigger response_alignment_guard
  before insert or update on public.response
  for each row execute function public.vrap_guard_response_alignment();

-- Evidence linked to a response must belong to the same vendor as the assessment.
create or replace function public.vrap_guard_response_evidence_alignment()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_vendor_id uuid;
begin
  select a.vendor_id into v_vendor_id
  from public.assessment a
  join public.response r on r.assessment_id = a.id
  where r.id = new.response_id;

  if not exists (
    select 1 from public.evidence e
    where e.id = new.evidence_id and e.vendor_id = v_vendor_id
  ) then
    raise exception 'evidence vendor does not match the response assessment vendor';
  end if;
  return new;
end;
$$;

create trigger response_evidence_alignment_guard
  before insert or update on public.response_evidence
  for each row execute function public.vrap_guard_response_evidence_alignment();

-- Vendor representatives may only submit metadata; never review outcomes or status.
create or replace function public.vrap_guard_evidence_write()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if public.vrap_current_role() = 'vendor_representative' then
    if tg_op = 'INSERT' then
      new.status := 'submitted';
      new.reviewer_note := null;
      new.created_by := auth.uid();
    else
      if new.status is distinct from old.status
         or new.reviewer_note is distinct from old.reviewer_note
         or new.vendor_id is distinct from old.vendor_id
         or new.created_by is distinct from old.created_by
         or new.id is distinct from old.id then
        raise exception 'vendor representatives may not change evidence review state';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger evidence_write_guard
  before insert or update on public.evidence
  for each row execute function public.vrap_guard_evidence_write();

-- Vendor representatives may only change status on actions they own.
create or replace function public.vrap_guard_remediation_action_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if public.vrap_current_role() = 'vendor_representative' then
    if new.id is distinct from old.id
       or new.vendor_id is distinct from old.vendor_id
       or new.finding_id is distinct from old.finding_id
       or new.title is distinct from old.title
       or new.owner_user_id is distinct from old.owner_user_id
       or new.owner_name is distinct from old.owner_name
       or new.due_date is distinct from old.due_date
       or new.created_at is distinct from old.created_at then
      raise exception 'vendor representatives may only update remediation action status';
    end if;
  end if;
  return new;
end;
$$;

create trigger remediation_action_guard
  before update on public.remediation_action
  for each row execute function public.vrap_guard_remediation_action_update();

-- Exception decision fields are approver/admin-only; proposer stays immutable.
create or replace function public.vrap_guard_exception_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.id is distinct from old.id
     or new.vendor_id is distinct from old.vendor_id
     or new.proposed_by is distinct from old.proposed_by
     or new.created_at is distinct from old.created_at then
    raise exception 'exception identity, vendor and proposer are immutable';
  end if;

  if public.vrap_current_role() is not null
     and not (public.vrap_is_admin() or public.vrap_is_approver()) then
    if new.status is distinct from old.status
       or new.decided_by is distinct from old.decided_by
       or new.decided_at is distinct from old.decided_at then
      raise exception 'only an approver or administrator may decide an exception';
    end if;
  end if;

  if new.status in ('active', 'retired')
     and (new.decided_by is null or new.decided_at is null) then
    raise exception 'decided_by and decided_at are required for decided exceptions';
  end if;

  -- Once decided, the agreed rationale/controls/expiry must be preserved.
  if old.status in ('active', 'retired') and not public.vrap_is_admin() then
    if new.title is distinct from old.title
       or new.rationale is distinct from old.rationale
       or new.compensating_controls is distinct from old.compensating_controls
       or new.expiry_date is distinct from old.expiry_date then
      raise exception 'decided exception terms are immutable except to administrators';
    end if;
  end if;

  return new;
end;
$$;

create trigger risk_exception_guard
  before update on public.risk_exception
  for each row execute function public.vrap_guard_exception_update();

-- A reassessment trigger's assessment must belong to the same vendor.
create or replace function public.vrap_guard_reassessment_trigger()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.assessment_id is not null
     and not exists (
       select 1 from public.assessment a
       where a.id = new.assessment_id and a.vendor_id = new.vendor_id
     ) then
    raise exception 'assessment vendor does not match the reassessment trigger vendor';
  end if;
  return new;
end;
$$;

create trigger reassessment_trigger_alignment_guard
  before insert or update on public.reassessment_trigger
  for each row execute function public.vrap_guard_reassessment_trigger();

-- ---------------------------------------------------------------------------
-- RLS is mandatory. Policies + grants are in 20261204000002_rls_policies.sql.
-- ---------------------------------------------------------------------------

alter table public.vendor                   enable row level security;
alter table public.business_service         enable row level security;
alter table public.user_profile             enable row level security;
alter table public.user_vendor_assignment   enable row level security;
alter table public.vendor_service_dependency enable row level security;
alter table public.questionnaire_template   enable row level security;
alter table public.question                 enable row level security;
alter table public.assessment               enable row level security;
alter table public.response                 enable row level security;
alter table public.evidence                 enable row level security;
alter table public.response_evidence        enable row level security;
alter table public.risk_score_record        enable row level security;
alter table public.resilience_record        enable row level security;
alter table public.finding                  enable row level security;
alter table public.remediation_action       enable row level security;
alter table public.risk_exception           enable row level security;
alter table public.reassessment_trigger     enable row level security;
alter table public.audit_event              enable row level security;
