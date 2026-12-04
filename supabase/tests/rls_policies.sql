-- VRAP RLS regression tests (pgTAP). Local disposable database only.
--
-- HOW TO RUN (Bun-only; invoke the Supabase CLI with bunx):
--   bunx supabase start          # start the local stack
--   bunx supabase db reset       # apply migrations + seed.sql from scratch
--   bunx supabase test db        # runs every supabase/tests/*.sql with pgTAP
--
-- Supabase's test runner applies migrations first, so only fixtures unique to
-- these tests are created below. auth.users rows are created here for test
-- personas only because this is a throwaway local DB; the application seed does
-- NOT insert auth.users (demo auth users are created through Supabase Auth).
--
-- Role/GUC pattern: `set local role authenticated` plus both
-- request.jwt.claim.sub and request.jwt.claims so auth.uid() resolves in any
-- Supabase version. RLS-denied SELECT returns zero rows (no error); RLS-denied
-- INSERT/UPDATE-with-check raises SQLSTATE 42501; guard triggers raise P0001.

begin;
select plan(38);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser/migration role, RLS bypassed for setup)
-- ---------------------------------------------------------------------------

insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-0000000000b1'::uuid, '00000000-0000-0000-0000-000000000000'::uuid,
   'authenticated', 'authenticated', 'rls-admin@example.test', 'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-0000-0000-0000000000b2'::uuid, '00000000-0000-0000-0000-000000000000'::uuid,
   'authenticated', 'authenticated', 'rls-reviewer@example.test', 'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-0000-0000-0000000000b3'::uuid, '00000000-0000-0000-0000-000000000000'::uuid,
   'authenticated', 'authenticated', 'rls-approver@example.test', 'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('00000000-0000-0000-0000-0000000000b4'::uuid, '00000000-0000-0000-0000-000000000000'::uuid,
   'authenticated', 'authenticated', 'rls-vendor@example.test', 'x', now(), now(), now(), '{}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;

insert into public.user_profile (id, role, display_name, active)
values
  ('00000000-0000-0000-0000-0000000000b1'::uuid, 'administrator',         'RLS Admin',         true),
  ('00000000-0000-0000-0000-0000000000b2'::uuid, 'reviewer',              'RLS Reviewer',      true),
  ('00000000-0000-0000-0000-0000000000b3'::uuid, 'approver',              'RLS Approver',      true),
  ('00000000-0000-0000-0000-0000000000b4'::uuid, 'vendor_representative', 'RLS Vendor Rep',    true)
on conflict (id) do nothing;

-- Two vendors: the representative is assigned only to Vendor A.
insert into public.vendor (id, name, service_criticality, data_sensitivity, system_access, geographic_exposure)
values
  ('d0000000-0000-0000-0000-000000000001'::uuid, 'RLS Vendor A', 4, 3, 3, 2),
  ('d0000000-0000-0000-0000-000000000002'::uuid, 'RLS Vendor B', 5, 5, 4, 3)
on conflict (id) do nothing;

insert into public.user_vendor_assignment (user_id, vendor_id)
values ('00000000-0000-0000-0000-0000000000b4'::uuid, 'd0000000-0000-0000-0000-000000000001'::uuid)
on conflict do nothing;

insert into public.questionnaire_template (id, version, title, active)
values ('e0000000-0000-0000-0000-000000000001'::uuid, 1, 'RLS Test Template', true)
on conflict (id) do nothing;

insert into public.question (id, template_id, domain, prompt, weight, sort_order)
values ('f0000000-0000-0000-0000-000000000001'::uuid,
        'e0000000-0000-0000-0000-000000000001'::uuid, 'access', 'Test question?', 1.0, 1)
on conflict (id) do nothing;

insert into public.assessment (id, vendor_id, template_id, version, status, due_date)
values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'd0000000-0000-0000-0000-000000000001'::uuid,
   'e0000000-0000-0000-0000-000000000001'::uuid, 1, 'draft', date '2027-01-01'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'd0000000-0000-0000-0000-000000000002'::uuid,
   'e0000000-0000-0000-0000-000000000001'::uuid, 1, 'draft', date '2027-01-01')
on conflict (id) do nothing;

insert into public.response (id, assessment_id, question_id, answer)
values
  ('r0000000-0000-0000-0000-000000000001'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid,
   'f0000000-0000-0000-0000-000000000001'::uuid, 'no'),
  ('r0000000-0000-0000-0000-000000000002'::uuid, 'a0000000-0000-0000-0000-000000000002'::uuid,
   'f0000000-0000-0000-0000-000000000001'::uuid, 'no')
on conflict (id) do nothing;

insert into public.evidence (id, vendor_id, title, type, filename_reference, status)
values
  ('v0000000-0000-0000-0000-000000000001'::uuid, 'd0000000-0000-0000-0000-000000000001'::uuid,
   'Evidence A', 'policy', 'evidence-a.txt (label only)', 'submitted'),
  ('v0000000-0000-0000-0000-000000000002'::uuid, 'd0000000-0000-0000-0000-000000000002'::uuid,
   'Evidence B', 'policy', 'evidence-b.txt (label only)', 'submitted')
on conflict (id) do nothing;

insert into public.remediation_action (id, vendor_id, title, owner_user_id, status)
values ('t0000000-0000-0000-0000-000000000001'::uuid,
        'd0000000-0000-0000-0000-000000000001'::uuid, 'Fix finding',
        '00000000-0000-0000-0000-0000000000b4'::uuid, 'open')
on conflict (id) do nothing;

insert into public.audit_event (actor, action, entity_type, entity_id)
values ('00000000-0000-0000-0000-0000000000b2'::uuid,
        'assessment.recommendation_submitted', 'assessment',
        'a0000000-0000-0000-0000-000000000001'::uuid);

-- ---------------------------------------------------------------------------
-- 1-8: anon has no grants and no policies; every core table is denied.
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select 1 from public.vendor $$,             '42501', null, 'anon cannot read vendor');
select throws_ok($$ select 1 from public.user_profile $$,      '42501', null, 'anon cannot read user_profile');
select throws_ok($$ select 1 from public.assessment $$,        '42501', null, 'anon cannot read assessment');
select throws_ok($$ select 1 from public.response $$,          '42501', null, 'anon cannot read response');
select throws_ok($$ select 1 from public.evidence $$,          '42501', null, 'anon cannot read evidence');
select throws_ok($$ select 1 from public.finding $$,           '42501', null, 'anon cannot read finding');
select throws_ok($$ select 1 from public.risk_exception $$,    '42501', null, 'anon cannot read risk_exception');
select throws_ok($$ select 1 from public.audit_event $$,       '42501', null, 'anon cannot read audit_event');
reset role;

-- ---------------------------------------------------------------------------
-- 9-26: vendor representative (assigned only to Vendor A)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b4';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';

select is((select count(*)::bigint from public.vendor
           where id = 'd0000000-0000-0000-0000-000000000002'::uuid), 0::bigint,
          'vendor rep cannot select unassigned vendor by id');
select is((select count(*)::bigint from public.assessment
           where id = 'a0000000-0000-0000-0000-000000000002'::uuid), 0::bigint,
          'vendor rep cannot select unassigned assessment');
select is((select count(*)::bigint from public.response
           where id = 'r0000000-0000-0000-0000-000000000002'::uuid), 0::bigint,
          'vendor rep cannot select unassigned response');
select is((select count(*)::bigint from public.evidence
           where id = 'v0000000-0000-0000-0000-000000000002'::uuid), 0::bigint,
          'vendor rep cannot select unassigned evidence');

select is((select count(*)::bigint from public.vendor
           where id = 'd0000000-0000-0000-0000-000000000001'::uuid), 1::bigint,
          'vendor rep can select assigned vendor');
select is((select count(*)::bigint from public.assessment
           where id = 'a0000000-0000-0000-0000-000000000001'::uuid), 1::bigint,
          'vendor rep can select assigned assessment');

select throws_ok($$ insert into public.vendor (name) values ('RLS Forbidden Vendor') $$,
                 '42501', null, 'vendor rep cannot insert vendor');
select is((select name from public.vendor
           where id = 'd0000000-0000-0000-0000-000000000001'::uuid), 'RLS Vendor A',
          'vendor rep cannot update vendor name');
select throws_ok($$ insert into public.user_vendor_assignment
                     (user_id, vendor_id) values
                     ('00000000-0000-0000-0000-0000000000b4'::uuid,
                      'd0000000-0000-0000-0000-000000000002'::uuid) $$,
                 '42501', null, 'vendor rep cannot self-assign another vendor');
select throws_ok($$ update public.user_profile set role = 'administrator'::public.vrap_role
                     where id = '00000000-0000-0000-0000-0000000000b4'::uuid $$,
                 'P0001', null, 'vendor rep cannot escalate own role');
select is((select count(*)::bigint from public.assessment
           where id = 'a0000000-0000-0000-0000-000000000001'::uuid
             and decision is not null), 0::bigint,
          'vendor rep cannot record a decision');
select is((select count(*)::bigint from public.assessment
           where id = 'a0000000-0000-0000-0000-000000000001'::uuid
             and recommendation is not null), 0::bigint,
          'vendor rep cannot record a recommendation');
select throws_ok($$ update public.evidence set status = 'verified'::public.vrap_evidence_status
                     where id = 'v0000000-0000-0000-0000-000000000001'::uuid $$,
                 'P0001', null, 'vendor rep cannot change evidence review status');
select lives_ok($$ insert into public.evidence
                     (id, vendor_id, title, type, filename_reference)
                     values ('v0000000-0000-0000-0000-000000000009'::uuid,
                             'd0000000-0000-0000-0000-000000000001'::uuid,
                             'Rep supplied metadata', 'policy', 'rep-label.txt (label only)') $$,
                 'vendor rep may submit evidence metadata for assigned vendor');

select lives_ok($$ update public.response set answer = 'yes'::public.vrap_answer
                     where id = 'r0000000-0000-0000-0000-000000000001'::uuid $$,
                 'vendor rep may update answer on assigned response');
select is((select answer::text from public.response
           where id = 'r0000000-0000-0000-0000-000000000001'::uuid), 'yes',
          'vendor rep answer change persisted');
select lives_ok($$ update public.remediation_action set status = 'done'::public.vrap_action_status
                     where id = 't0000000-0000-0000-0000-000000000001'::uuid $$,
                 'vendor rep may update status on own remediation action');
select is((select status::text from public.remediation_action
           where id = 't0000000-0000-0000-0000-000000000001'::uuid), 'done',
          'vendor rep action status change persisted');
reset role;

-- ---------------------------------------------------------------------------
-- 27-29: approver is read-only on responses; reviewer may edit them.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b3';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';
select is((select answer::text from public.response
           where id = 'r0000000-0000-0000-0000-000000000001'::uuid), 'yes',
          'approver cannot edit response answer');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select lives_ok($$ update public.response set answer = 'no'::public.vrap_answer
                     where id = 'r0000000-0000-0000-0000-000000000001'::uuid $$,
                 'reviewer can edit response answer');
select is((select answer::text from public.response
           where id = 'r0000000-0000-0000-0000-000000000001'::uuid), 'no',
          'reviewer answer change persisted');

-- ---------------------------------------------------------------------------
-- 30-32: decisions and recommendations are human, role-separated actions.
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b3';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';
select lives_ok($$ update public.assessment
                     set decision = 'approved'::public.vrap_decision,
                         decision_by = auth.uid(),
                         decision_at = now()
                     where id = 'a0000000-0000-0000-0000-000000000001'::uuid $$,
                 'approver can record a decision');
select is((select decision::text from public.assessment
           where id = 'a0000000-0000-0000-0000-000000000001'::uuid), 'approved',
          'approver decision persisted');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select throws_ok($$ update public.assessment set decision = 'approved'::public.vrap_decision
                     where id = 'a0000000-0000-0000-0000-000000000002'::uuid $$,
                 'P0001', null, 'reviewer cannot record an approver decision');

-- ---------------------------------------------------------------------------
-- 33-35: audit_event is append-only from trusted paths; representatives denied.
-- ---------------------------------------------------------------------------
select throws_ok($$ update public.audit_event set action = 'forged' $$,
                 '42501', null, 'no client may update audit events');
select throws_ok($$ delete from public.audit_event $$,
                 '42501', null, 'no client may delete audit events');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b4';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';
select throws_ok($$ insert into public.audit_event (actor, action, entity_type)
                     values (auth.uid(), 'forged', 'assessment') $$,
                 '42501', null, 'vendor rep cannot forge audit events');
reset role;

-- ---------------------------------------------------------------------------
-- 36-38: reviewer proposes an exception; only an approver can decide it.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select lives_ok($$ insert into public.risk_exception
                     (id, vendor_id, title, rationale, compensating_controls, expiry_date,
                      status, proposed_by)
                     values ('e0000000-0000-0000-0000-000000000009'::uuid,
                             'd0000000-0000-0000-0000-000000000001'::uuid,
                             'RLS test exception', 'Test rationale', 'Test control',
                             date '2027-12-31', 'proposed'::public.vrap_exception_status,
                             auth.uid()) $$,
                 'reviewer can propose an exception');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b3';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}';
select lives_ok($$ update public.risk_exception
                     set status = 'active'::public.vrap_exception_status,
                         decided_by = auth.uid(),
                         decided_at = now()
                     where id = 'e0000000-0000-0000-0000-000000000009'::uuid $$,
                 'approver can decide an exception');
select is((select status::text from public.risk_exception
           where id = 'e0000000-0000-0000-0000-000000000009'::uuid), 'active',
          'approver exception decision persisted');
reset role;

select * from finish();
rollback;
