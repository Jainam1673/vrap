-- VRAP deterministic DEMO seed. Fictional/synthetic records only.
--
-- ASSUMPTIONS / SAFETY
--   * This seed targets a DISPOSABLE LOCAL/DEVELOPMENT database. It never wipes
--     or resets anything; it only inserts with ON CONFLICT DO NOTHING (or a
--     guarded NOT EXISTS for the append-only audit log) where practical.
--   * DO NOT insert auth.users rows here. Demo auth users must be created through
--     Supabase Auth (e.g. Auth > Users in local Supabase Studio, or the Auth API)
--     with the exact fixed IDs below so that user_profile's FK to auth.users is
--     satisfied. Profile/assignment inserts are guarded and are skipped when the
--     matching auth user has not been created yet; re-run the seed afterwards.
--   * No real vendor evidence, personal data, credentials or secrets are present
--     here. Every name and reference is invented.
--   * Evidence `filename_reference` is METADATA ONLY: a label, not an uploaded
--     file, not a Storage object, and not a public URL.
--   * Scores/bands below are ILLUSTRATIVE and pending validation. They are a
--     decision aid, never an automatic approval or compliance claim.
--
-- Local workflow (Bun-only; invoke the Supabase CLI with bunx):
--   bunx supabase start
--   bunx supabase db reset          # applies migrations then seed.sql
--   bunx supabase test db           # runs supabase/tests/*.sql with pgTAP

-- Demo auth user IDs (create these via Supabase Auth first):
--   administrator        00000000-0000-0000-0000-0000000000a1
--   reviewer             00000000-0000-0000-0000-0000000000a2
--   approver             00000000-0000-0000-0000-0000000000a3
--   vendor representative 00000000-0000-0000-0000-0000000000a4

-- ---------------------------------------------------------------------------
-- Trusted profile + assignment (guarded on auth.users)
-- ---------------------------------------------------------------------------

insert into public.user_profile (id, role, display_name, active)
select v.id, v.role::public.vrap_role, v.display_name, true
from (values
  ('00000000-0000-0000-0000-0000000000a1'::uuid, 'administrator',         'Demo Administrator'),
  ('00000000-0000-0000-0000-0000000000a2'::uuid, 'reviewer',              'Demo Reviewer'),
  ('00000000-0000-0000-0000-0000000000a3'::uuid, 'approver',              'Demo Approver'),
  ('00000000-0000-0000-0000-0000000000a4'::uuid, 'vendor_representative', 'Demo Vendor Representative')
) as v(id, role, display_name)
where exists (select 1 from auth.users u where u.id = v.id)
on conflict (id) do update
  set role = excluded.role,
      display_name = excluded.display_name,
      active = true;

insert into public.user_vendor_assignment (user_id, vendor_id)
select '00000000-0000-0000-0000-0000000000a4'::uuid, v.id
from (values
  ('10000000-0000-0000-0000-000000000001'::uuid),
  ('10000000-0000-0000-0000-000000000004'::uuid)
) as v(id)
where exists (
  select 1 from public.user_profile p
  where p.id = '00000000-0000-0000-0000-0000000000a4'::uuid
)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Vendors and business services
-- ---------------------------------------------------------------------------

-- Inherent-exposure ratings are ILLUSTRATIVE 1-5 values. The fifth provisional
-- factor (dependency/concentration) is derived from vendor_service_dependency,
-- not stored on the vendor row.
insert into public.vendor
  (id, name, category, location, owner_name, contact, notes, personal_data, ai_use,
   service_criticality, data_sensitivity, system_access, geographic_exposure,
   lifecycle_status, next_reassessment_date, created_at, updated_at)
values
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Nimbus Cloud Hosting', 'Cloud infrastructure',
   'IE', 'A. Okafor', 'nimbus.demo@example.test', 'Fictional IaaS provider used by the demo.',
   false, false, 5, 4, 4, 2, 'active', DATE '2027-06-01', TIMESTAMPTZ '2026-01-15T09:00:00Z', TIMESTAMPTZ '2026-10-10T09:00:00Z'),
  ('10000000-0000-0000-0000-000000000002'::uuid, 'Meridian Payments Ltd', 'Payment processing',
   'GB', 'B. Shah', 'meridian.demo@example.test', 'Fictional card processor.',
   true, false, 5, 5, 4, 2, 'under_review', DATE '2027-01-31', TIMESTAMPTZ '2026-02-02T09:00:00Z', TIMESTAMPTZ '2026-10-01T09:00:00Z'),
  ('10000000-0000-0000-0000-000000000003'::uuid, 'Cobalt Analytics', 'Data analytics',
   'US', 'C. Diaz', 'cobalt.demo@example.test', 'Fictional analytics vendor.',
   true, true, 4, 5, 3, 4, 'active', DATE '2027-03-15', TIMESTAMPTZ '2026-03-11T09:00:00Z', TIMESTAMPTZ '2026-09-20T09:00:00Z'),
  ('10000000-0000-0000-0000-000000000004'::uuid, 'Evergreen Facilities', 'Facilities management',
   'DE', 'D. Weber', 'evergreen.demo@example.test', 'Fictional facilities contractor.',
   false, false, 3, 1, 2, 2, 'on_hold', DATE '2027-09-01', TIMESTAMPTZ '2026-04-05T09:00:00Z', TIMESTAMPTZ '2026-08-30T09:00:00Z')
on conflict (id) do nothing;

insert into public.business_service
  (id, name, criticality, description)
values
  ('20000000-0000-0000-0000-000000000001'::uuid, 'Payment Processing', 5, 'Customer card payments.'),
  ('20000000-0000-0000-0000-000000000002'::uuid, 'Customer Portal', 4, 'Customer-facing web portal.'),
  ('20000000-0000-0000-0000-000000000003'::uuid, 'Data Warehouse', 4, 'Internal reporting warehouse.'),
  ('20000000-0000-0000-0000-000000000004'::uuid, 'Identity & Access', 5, 'Internal SSO and access control.')
on conflict (id) do nothing;

insert into public.vendor_service_dependency
  (vendor_id, service_id, dependency_type, concentration_pct)
values
  ('10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'primary',   80.00),
  ('10000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'partial',   35.00),
  ('10000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, 'primary',   95.00),
  ('10000000-0000-0000-0000-000000000003'::uuid, '20000000-0000-0000-0000-000000000003'::uuid, 'primary',   60.00),
  ('10000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, 'backup',    null)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Questionnaire template and 8 illustrative weighted questions
-- (weights sum to 1.00; illustrative, pending validation)
-- ---------------------------------------------------------------------------

insert into public.questionnaire_template (id, version, title, active)
values ('30000000-0000-0000-0000-000000000001'::uuid, 1, 'VRAP Core Questionnaire v1', true)
on conflict (id) do nothing;

insert into public.question (id, template_id, domain, prompt, weight, sort_order)
values
  ('40000000-0000-0000-0000-000000000001'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'access',      'Is multi-factor authentication enforced for all administrative access?', 0.150, 1),
  ('40000000-0000-0000-0000-000000000002'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'access',      'Are privileged accounts reviewed at least annually?',                     0.150, 2),
  ('40000000-0000-0000-0000-000000000003'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'data',        'Is customer data encrypted at rest and in transit?',                      0.150, 3),
  ('40000000-0000-0000-0000-000000000004'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'data',        'Is personal data minimised and deletion supported?',                      0.100, 4),
  ('40000000-0000-0000-0000-000000000005'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'resilience',  'Is a tested continuity plan in place?',                                   0.150, 5),
  ('40000000-0000-0000-0000-000000000006'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'resilience',  'Is a recovery time objective documented?',                                0.100, 6),
  ('40000000-0000-0000-0000-000000000007'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'governance',  'Are subcontractors disclosed and contractually bound?',                   0.100, 7),
  ('40000000-0000-0000-0000-000000000008'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'governance',  'Is an independent assurance report available?',                           0.100, 8)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Assessments (versions; prior decisions are preserved)
-- ---------------------------------------------------------------------------

insert into public.assessment
  (id, vendor_id, template_id, version, status, due_date, submitted_at,
   reviewer_rationale, recommendation, recommendation_by, decision,
   decision_rationale, decision_by, decision_at, reassessment_horizon_days,
   created_at, updated_at)
values
  ('50000000-0000-0000-0000-000000000001'::uuid,
   '10000000-0000-0000-0000-000000000001'::uuid, '30000000-0000-0000-0000-000000000001'::uuid,
   1, 'decision', DATE '2026-10-15', TIMESTAMPTZ '2026-10-10T09:00:00Z',
   'Core controls evidenced; regional failover exercise remains outstanding.',
   'conditional', '00000000-0000-0000-0000-0000000000a2'::uuid,
   'conditional', 'Human approval with two owned follow-up actions; not an automatic approval.',
   '00000000-0000-0000-0000-0000000000a3'::uuid, TIMESTAMPTZ '2026-10-14T14:30:00Z', 365,
   TIMESTAMPTZ '2026-08-01T09:00:00Z', TIMESTAMPTZ '2026-10-14T14:30:00Z'),
  ('50000000-0000-0000-0000-000000000002'::uuid,
   '10000000-0000-0000-0000-000000000001'::uuid, '30000000-0000-0000-0000-000000000001'::uuid,
   2, 'draft', DATE '2027-06-01', null,
   null, null, null, null, null, null, null, 365,
   TIMESTAMPTZ '2026-10-14T15:00:00Z', TIMESTAMPTZ '2026-10-14T15:00:00Z'),
  ('50000000-0000-0000-0000-000000000003'::uuid,
   '10000000-0000-0000-0000-000000000002'::uuid, '30000000-0000-0000-0000-000000000001'::uuid,
   1, 'in_review', DATE '2026-11-05', TIMESTAMPTZ '2026-10-28T09:00:00Z',
   'Awaiting backup restoration evidence.', null, null, null, null, null, null, null,
   TIMESTAMPTZ '2026-09-01T09:00:00Z', TIMESTAMPTZ '2026-10-28T09:00:00Z'),
  ('50000000-0000-0000-0000-000000000004'::uuid,
   '10000000-0000-0000-0000-000000000003'::uuid, '30000000-0000-0000-0000-000000000001'::uuid,
   1, 'vendor_complete', DATE '2026-10-01', TIMESTAMPTZ '2026-09-25T09:00:00Z',
   null, null, null, null, null, null, null, null,
   TIMESTAMPTZ '2026-08-10T09:00:00Z', TIMESTAMPTZ '2026-09-25T09:00:00Z'),
  ('50000000-0000-0000-0000-000000000005'::uuid,
   '10000000-0000-0000-0000-000000000004'::uuid, '30000000-0000-0000-0000-000000000001'::uuid,
   1, 'draft', DATE '2027-01-15', null,
   null, null, null, null, null, null, null, null,
   TIMESTAMPTZ '2026-11-01T09:00:00Z', TIMESTAMPTZ '2026-11-01T09:00:00Z')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Responses (answer 'na' is excluded/normalised by scoring code, not zeroed here)
-- ---------------------------------------------------------------------------

insert into public.response (id, assessment_id, question_id, answer, comment, updated_by, updated_at)
values
  ('60000000-0000-0000-0000-000000000001'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000001'::uuid, 'yes',     'Enforced via SSO policy.',        null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000002'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000002'::uuid, 'partial', 'Quarterly review documented.',    null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000003'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000003'::uuid, 'yes',     'TLS 1.2 and AES-256 confirmed.',  null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000004'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'na',      'No personal data processed.',      null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000005'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000005'::uuid, 'partial', 'Plan approved; exercise pending.', null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000006'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000006'::uuid, 'yes',     'RTO of 4 hours documented.',      null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000007'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000007'::uuid, 'yes',     'Subcontractor list supplied.',     null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000008'::uuid, '50000000-0000-0000-0000-000000000001'::uuid, '40000000-0000-0000-0000-000000000008'::uuid, 'partial', 'Report dated 2025, stale.',        null, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000009'::uuid, '50000000-0000-0000-0000-000000000003'::uuid, '40000000-0000-0000-0000-000000000001'::uuid, 'yes',     'MFA confirmed.',                   null, TIMESTAMPTZ '2026-10-27T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000010'::uuid, '50000000-0000-0000-0000-000000000003'::uuid, '40000000-0000-0000-0000-000000000003'::uuid, 'yes',     'Encryption confirmed.',             null, TIMESTAMPTZ '2026-10-27T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000011'::uuid, '50000000-0000-0000-0000-000000000003'::uuid, '40000000-0000-0000-0000-000000000005'::uuid, 'no',      'No restoration test performed.',   null, TIMESTAMPTZ '2026-10-27T09:00:00Z'),
  ('60000000-0000-0000-0000-000000000012'::uuid, '50000000-0000-0000-0000-000000000003'::uuid, '40000000-0000-0000-0000-000000000006'::uuid, 'partial', 'RTO drafted but not approved.',    null, TIMESTAMPTZ '2026-10-27T09:00:00Z')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Evidence METADATA. filename_reference is a reference label only: there is no
-- upload, no Storage object, no public URL, and no malware scanning in the MVP.
-- ---------------------------------------------------------------------------

insert into public.evidence
  (id, vendor_id, title, type, filename_reference, owner, valid_until, status,
   reviewer_note, created_by, created_at)
values
  ('70000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid,
   'SSO/MFA policy statement', 'policy', 'nimbus-sso-policy-2026.pdf (label only)', 'A. Okafor',
   DATE '2027-01-31', 'verified', 'Matches response 1.', '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-10-08T09:00:00Z'),
  ('70000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000001'::uuid,
   'Encryption configuration extract', 'configuration', 'nimbus-encryption-extract.txt (label only)', 'A. Okafor',
   DATE '2026-06-30', 'verified', 'Expired: request current extract.', '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-03-01T09:00:00Z'),
  ('70000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000001'::uuid,
   'Continuity plan v3', 'plan', 'nimbus-bcp-v3.docx (label only)', 'A. Okafor',
   DATE '2027-05-20', 'clarification', 'Exercise outcome not supplied.', '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-09-15T09:00:00Z'),
  ('70000000-0000-0000-0000-000000000004'::uuid, '10000000-0000-0000-0000-000000000002'::uuid,
   'Backup restore test record', 'test result', 'meridian-restore-test.xlsx (label only)', 'B. Shah',
   DATE '2027-02-28', 'submitted', null, '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-10-27T09:00:00Z'),
  ('70000000-0000-0000-0000-000000000005'::uuid, '10000000-0000-0000-0000-000000000003'::uuid,
   'Independent assurance report', 'assurance report', 'cobalt-audit-2025.pdf (label only)', 'C. Diaz',
   DATE '2026-05-31', 'rejected', 'Superseded; request 2026 report.', '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-06-02T09:00:00Z'),
  ('70000000-0000-0000-0000-000000000006'::uuid, '10000000-0000-0000-0000-000000000004'::uuid,
   'Continuity exercise outcome', 'test result', 'evergreen-exercise-2025.pdf (label only)', 'D. Weber',
   DATE '2026-11-30', 'submitted', null, '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-11-02T09:00:00Z'),
  ('70000000-0000-0000-0000-000000000007'::uuid, '10000000-0000-0000-0000-000000000001'::uuid,
    'Independent assurance report 2025', 'assurance report', 'nimbus-assurance-2025.pdf (label only)', 'A. Okafor',
    DATE '2026-05-31', 'verified', 'Stale: 2026 report requested.', '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-10-08T09:00:00Z')
on conflict (id) do nothing;

insert into public.response_evidence (response_id, evidence_id)
values
  ('60000000-0000-0000-0000-000000000001'::uuid, '70000000-0000-0000-0000-000000000001'::uuid),
  ('60000000-0000-0000-0000-000000000003'::uuid, '70000000-0000-0000-0000-000000000002'::uuid),
  ('60000000-0000-0000-0000-000000000005'::uuid, '70000000-0000-0000-0000-000000000003'::uuid),
  ('60000000-0000-0000-0000-000000000011'::uuid, '70000000-0000-0000-0000-000000000004'::uuid),
  ('60000000-0000-0000-0000-000000000008'::uuid, '70000000-0000-0000-0000-000000000007'::uuid)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Illustrative risk score with reproducible, explainable breakdown
-- factor_score (1-5) * weight * 20 = contribution: 5*.30*20 + 4*.25*20 +
-- 4*.20*20 + 3*.15*20 + 2*.10*20 = 30 + 20 + 16 + 9 + 4 = 79 (band "high").
-- ---------------------------------------------------------------------------

insert into public.risk_score_record
  (id, assessment_id, calculation_version, inherent_score, inherent_band, breakdown, created_at)
values
  ('80000000-0000-0000-0000-000000000001'::uuid,
   '50000000-0000-0000-0000-000000000001'::uuid,
   'illustrative-1.0', 79.00, 'high',
   '{
     "status": "illustrative - pending validation",
     "weights": {
       "service_criticality": 0.30,
       "data_sensitivity": 0.25,
       "system_access": 0.20,
       "dependency_concentration": 0.15,
       "geographic_exposure": 0.10
     },
     "factor_scores": {
       "service_criticality": 5,
       "data_sensitivity": 4,
       "system_access": 4,
       "dependency_concentration": 3,
       "geographic_exposure": 2
     },
     "contributions": {
       "service_criticality": 30,
       "data_sensitivity": 20,
       "system_access": 16,
       "dependency_concentration": 9,
       "geographic_exposure": 4
     },
     "band_thresholds": {"low": [0, 39], "moderate": [40, 59], "high": [60, 79], "critical": [80, 100]},
     "na_policy": "N/A answers excluded from the aggregate",
     "note": "Decision aid only; not a certification or automatic approval."
   }'::jsonb,
   TIMESTAMPTZ '2026-10-10T09:05:00Z')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Resilience records (separate from cyber risk; a plan is not proof of recovery)
-- ---------------------------------------------------------------------------

insert into public.resilience_record
  (vendor_id, continuity_plan_status, last_exercise_date, last_exercise_outcome,
   rto_hours, notes, readiness_status, readiness_reasons, updated_at)
values
  ('10000000-0000-0000-0000-000000000001'::uuid, 'approved', DATE '2026-09-12', 'passed', 4.00,
   'Plan approved; regional failover not yet exercised.', 'partially_ready',
   '[{"gap":"regional failover untested","severity":"medium"}]'::jsonb, TIMESTAMPTZ '2026-10-10T09:00:00Z'),
  ('10000000-0000-0000-0000-000000000002'::uuid, 'draft', null, null, 2.00,
   'Plan in draft; no exercise recorded.', 'not_ready',
   '[{"gap":"plan not approved","severity":"high"},{"gap":"no exercise","severity":"high"}]'::jsonb, TIMESTAMPTZ '2026-10-28T09:00:00Z'),
  ('10000000-0000-0000-0000-000000000003'::uuid, 'none', null, null, null,
   'No continuity plan supplied.', 'not_ready',
   '[{"gap":"no continuity plan","severity":"critical"},{"gap":"RTO not provided","severity":"medium"}]'::jsonb, TIMESTAMPTZ '2026-09-25T09:00:00Z'),
  ('10000000-0000-0000-0000-000000000004'::uuid, 'approved', DATE '2025-11-01', 'failed', 24.00,
   'Last exercise failed; remediation tracked.', 'partially_ready',
   '[{"gap":"failed exercise not retested","severity":"high"}]'::jsonb, TIMESTAMPTZ '2026-08-30T09:00:00Z')
on conflict (vendor_id) do nothing;

-- ---------------------------------------------------------------------------
-- Findings, owned/due remediation actions
-- ---------------------------------------------------------------------------

insert into public.finding
  (id, vendor_id, title, severity, description, status, created_by, created_at)
values
  ('90000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000001'::uuid,
   'Privileged access recertification gap', 'medium', 'Annual recertification evidence stale.', 'open',
   '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-10-11T09:00:00Z'),
  ('90000000-0000-0000-0000-000000000002'::uuid, '10000000-0000-0000-0000-000000000002'::uuid,
   'Backup restoration untested', 'high', 'No successful restore test in last 12 months.', 'open',
   '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-10-29T09:00:00Z'),
  ('90000000-0000-0000-0000-000000000003'::uuid, '10000000-0000-0000-0000-000000000003'::uuid,
   'Shared administrative credentials reported', 'critical', 'Screening response indicates shared admin accounts.', 'in_progress',
   '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-09-26T09:00:00Z')
on conflict (id) do nothing;

insert into public.remediation_action
  (id, finding_id, vendor_id, title, owner_user_id, owner_name, due_date, status, created_at)
values
  ('a0000000-0000-0000-0000-000000000001'::uuid, '90000000-0000-0000-0000-000000000001'::uuid,
   '10000000-0000-0000-0000-000000000001'::uuid, 'Submit 2026 access recertification extract',
   '00000000-0000-0000-0000-0000000000a4'::uuid, 'Demo Vendor Representative', DATE '2026-11-30', 'open', TIMESTAMPTZ '2026-10-11T09:00:00Z'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, '90000000-0000-0000-0000-000000000002'::uuid,
   '10000000-0000-0000-0000-000000000002'::uuid, 'Perform and evidence restore test',
   null, 'Internal Platform Team', DATE '2026-10-31', 'in_progress', TIMESTAMPTZ '2026-10-29T09:00:00Z'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, '90000000-0000-0000-0000-000000000003'::uuid,
   '10000000-0000-0000-0000-000000000003'::uuid, 'Replace shared admin credentials',
   null, 'Cobalt Analytics', DATE '2026-09-30', 'done', TIMESTAMPTZ '2026-09-26T09:00:00Z'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, null,
   '10000000-0000-0000-0000-000000000001'::uuid, 'Provide current assurance report',
   '00000000-0000-0000-0000-0000000000a4'::uuid, 'Demo Vendor Representative', DATE '2026-12-15', 'open', TIMESTAMPTZ '2026-10-14T15:00:00Z')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Time-limited exception (internal only) and reassessment trigger
-- ---------------------------------------------------------------------------

insert into public.risk_exception
  (id, vendor_id, title, rationale, compensating_controls, expiry_date, status,
   proposed_by, decided_by, decided_at, created_at)
values
  ('b0000000-0000-0000-0000-000000000001'::uuid,
   '10000000-0000-0000-0000-000000000001'::uuid,
   'Temporary acceptance of untested regional failover',
   'Conditional approval pending an exercised regional failover plan.',
   'Manual failover runbook and monthly configuration review.',
   DATE '2027-03-31', 'active',
   '00000000-0000-0000-0000-0000000000a2'::uuid,
   '00000000-0000-0000-0000-0000000000a3'::uuid,
   TIMESTAMPTZ '2026-10-14T14:30:00Z', TIMESTAMPTZ '2026-10-12T09:00:00Z')
on conflict (id) do nothing;

insert into public.reassessment_trigger
  (id, vendor_id, assessment_id, reason, triggered_by, created_at)
values
  ('c0000000-0000-0000-0000-000000000001'::uuid,
   '10000000-0000-0000-0000-000000000002'::uuid,
   '50000000-0000-0000-0000-000000000003'::uuid,
   'Material change: acquisition of a downstream payment processor.',
   '00000000-0000-0000-0000-0000000000a2'::uuid, TIMESTAMPTZ '2026-11-01T09:00:00Z')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Audit events: append-only entries for the sensitive transitions above.
-- Guard with NOT EXISTS so re-running the demo seed does not fabricate duplicates.
-- ---------------------------------------------------------------------------

insert into public.audit_event (actor, action, entity_type, entity_id, metadata, created_at)
select e.actor, e.action, e.entity_type, e.entity_id, e.metadata, e.created_at
from (values
  ('00000000-0000-0000-0000-0000000000a2'::uuid, 'assessment.recommendation_submitted', 'assessment',
   '50000000-0000-0000-0000-000000000001'::uuid,
   '{"recommendation":"conditional"}'::jsonb, TIMESTAMPTZ '2026-10-12T09:00:00Z'),
  ('00000000-0000-0000-0000-0000000000a3'::uuid, 'assessment.decision_recorded', 'assessment',
   '50000000-0000-0000-0000-000000000001'::uuid,
   '{"decision":"conditional","human":true}'::jsonb, TIMESTAMPTZ '2026-10-14T14:30:00Z'),
  ('00000000-0000-0000-0000-0000000000a2'::uuid, 'exception.proposed', 'risk_exception',
   'b0000000-0000-0000-0000-000000000001'::uuid,
   '{"status":"proposed"}'::jsonb, TIMESTAMPTZ '2026-10-12T09:01:00Z'),
  ('00000000-0000-0000-0000-0000000000a3'::uuid, 'exception.decided', 'risk_exception',
   'b0000000-0000-0000-0000-000000000001'::uuid,
   '{"status":"active"}'::jsonb, TIMESTAMPTZ '2026-10-14T14:31:00Z')
) as e(actor, action, entity_type, entity_id, metadata, created_at)
where not exists (
  select 1 from public.audit_event a
  where a.actor = e.actor
    and a.action = e.action
    and a.entity_id = e.entity_id
);
