# VRAP Supabase layer

**Migrations are the source of truth.** Schema and authorization changes belong in
timestamped SQL files under `migrations/`. Do not hand-edit a remote database or
treat dashboard/SQL-editor changes as permanent. Nothing here was applied to a
remote project while authoring these files — everything is written for local-first
development.

## Files

| Path | Purpose |
|---|---|
| `migrations/20261204000001_initial_schema.sql` | 18 tables, enums, FKs, CHECKs, indexes, RLS enabled on every table, integrity triggers |
| `migrations/20261204000002_rls_policies.sql` | Trusted `SECURITY DEFINER` role helpers, role-based policies, explicit grants |
| `seed.sql` | Deterministic **fictional** demo data (no `auth.users` inserts) |
| `tests/rls_policies.sql` | pgTAP tests for anon/role boundaries and append-only audit events |

## Local workflow (Bun only)

```sh
bunx supabase start
bunx supabase db reset      # applies migrations, then seed.sql
bunx supabase test db       # runs supabase/tests/*.sql with pgTAP
bunx supabase db diff       # review changes before adding a new migration
```

`seed.sql` assumes a **disposable local/development database**. It never drops,
truncates, or wipes anything; inserts use `ON CONFLICT DO NOTHING` where practical
(and a `NOT EXISTS` guard for the append-only audit log). Never reseed a shared or
production database.

## Demo auth users

`seed.sql` deliberately does **not** insert `auth.users`. Create the four demo
users through Supabase Auth with these exact fixed IDs, then re-run the seed so
the guarded `user_profile` / `user_vendor_assignment` inserts take effect:

| Role | UUID |
|---|---|
| administrator | `00000000-0000-0000-0000-0000000000a1` |
| reviewer | `00000000-0000-0000-0000-0000000000a2` |
| approver | `00000000-0000-0000-0000-0000000000a3` |
| vendor_representative | `00000000-0000-0000-0000-0000000000a4` |

Vendor representatives are assigned only to `Nimbus Cloud Hosting` and
`Evergreen Facilities` in the seed.

## Conventions and assumptions for app code

- **Auth/authorization:** roles come from `user_profile.role` in the database,
  never from a browser-provided value or JWT `app_metadata`. `anon` has no grants
  and no policies on any VRAP table. `service_role` appears in no policy.
- **Recursion safety:** the five required helpers
  (`vrap_current_role()`, `vrap_is_admin()`, `vrap_is_reviewer()`,
  `vrap_is_approver()`, `vrap_assigned_vendor(uuid)`) are `SECURITY DEFINER` with
  `search_path = public, pg_temp`. That is why `user_profile` can have a policy
  that calls a helper which itself reads `user_profile`: the inner read bypasses
  RLS, so no policy cycle exists. Extra helpers `vrap_is_staff()`,
  `vrap_assessment_vendor(uuid)` and `vrap_evidence_vendor(uuid)` follow the same
  rule. Do not change them to `SECURITY INVOKER`.
- **Role permissions:** administrators manage the workspace; reviewers register
  vendors, map services, write responses/evidence/resilience/findings/actions and
  submit recommendations and propose exceptions; approvers record decisions and
  decide exceptions (and are read-only on responses); vendor representatives
  SELECT only rows for assigned vendors, write only `response.answer`/`comment`
  and `status` on remediation actions they own, and submit evidence metadata.
- **Column-level control:** clients are granted `UPDATE (answer, comment)` on
  `response`; `updated_by`/`updated_at` are set by a trigger. On
  `remediation_action` a guard trigger restricts representatives to `status`.
  On `evidence` a guard trigger forces representative inserts to `submitted` and
  forbids changing review status/notes.
- **Assessment history:** `vendor_id`, `template_id`, `version` and `id` are
  immutable via trigger. Reassessment creates a new version. Only approver/admin
  may write decision fields; a score never produces a decision.
- **Audit events:** append-only. No `UPDATE`/`DELETE` grant or policy exists for
  any client role. Only staff may `INSERT`, with `actor = auth.uid()`; trusted
  server code must independently authorise the underlying action before writing
  an entry. Never fabricate history.
- **Actor columns:** `created_by`, `updated_by`, `recommendation_by`,
  `decision_by`, `proposed_by`, `decided_by`, `triggered_by`, `owner_user_id` and
  `audit_event.actor` are plain `uuid` documented as referencing `user_profile.id`.
  They have no FK on purpose so synthetic seed data does not hard-depend on auth
  users; server code must populate them from a verified `auth.uid()`.
- **Vendor inherent-exposure ratings:** `service_criticality`,
  `data_sensitivity`, `system_access`, `geographic_exposure` are `smallint`
  `1..5` with `NOT NULL DEFAULT 1`. Dependency/concentration is **derived** from
  `vendor_service_dependency.concentration_pct`; there is no fifth vendor column.
- **Evidence is metadata only:** `filename_reference` is a label, not an upload,
  Storage object, public URL, or proof of malware scanning. No bucket is defined.
- **Illustrative scoring:** weights (30/25/20/15/10) and band thresholds in
  `risk_score_record.breakdown` are provisional pending validation. Question
  weights are fractions `0 < weight <= 1`. Decision values are
  `approved | conditional | on_hold | rejected`; recommendation is free text
  (suggested: `approve`, `conditional`, `hold`, `reject`, `reassess`).
  `readiness_status` is `ready | partially_ready | not_ready | unknown`;
  `last_exercise_outcome` is `passed | partial | failed | not_tested` or NULL;
  `lifecycle_status` is `active | under_review | on_hold | offboarded`.

## Verification status

The SQL in this directory was authored statically. No local Supabase stack was
running and no remote project was contacted, so migrations, seed and pgTAP tests
have **not been executed**. Run the commands above locally before relying on them.
