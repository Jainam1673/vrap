# OpenCode Prompt — Complete and Verify the Existing VRAP Application

Read the repository-root `AGENTS.md` and the installed skills relevant to this work first. This is an execution task: complete the existing VRAP app, not a greenfield rewrite.

## Mission

The application already exists. Your job is to **carefully verify every existing function end to end and repair every incomplete or broken one**, including frontend interaction, server/business logic, Supabase persistence, authentication/role authorization, RLS policies, audit behavior, linked records, reporting, tests, and documentation. Preserve existing working UI and behavior unless a specific change is required. Do not stop after an audit or plan.

The project documentation available in the repository/project context includes:

- `250104002016_VRAP_Minor_Project_Synopsis_Updated.docx`
- `VRAP_Feature_Catalogue_and_SOP.docx`
- `250104002016_VRAP_Mid_Semester_Progress_Report_V1.docx`
- `250104002016_VRAP_Progress_Presentation.pptx`
- `250104002016_VRAP_TA1_Project_Presentation.pptx`
- `VendorRiskAssessmentPortal_Minor_Project_Synopsis.docx`

Use the updated synopsis for the intended MVP, the SOP for the concrete feature inventory and demonstration sequence, the mid-semester report and progress deck for historical testing status, the TA-I deck for earlier context, and the original synopsis only for historical background. The SOP expressly warns that source presence does not imply independent testing. The last recorded check was only local server startup and `/login` rendering on 28 October 2026; treat that as historical evidence, not current completion. Do not use the historical 60% estimate as measured current progress.

The current user decisions are: **Supabase is the backend direction; Bun is mandatory; do not use npm/npx/yarn/pnpm.**

## Step 1 — Establish the true baseline

Inspect the complete repository and current Git state. Identify all app routes, components, links, visible buttons, forms, filters, server actions, route handlers, DB functions, schema/migrations, seed scripts, scoring code, auth/session code, reports and tests. Confirm package versions and use matching official docs and installed skills.

Use GitHub/Supabase/Vercel MCP conservatively. Verify project/environment identities before use. Start with read-only inspection. Do not reset remote databases, delete data, weaken RLS, change production settings, or deploy to production without explicit authorization.

Run non-destructive baseline checks using Bun. Record existing failures separately from regressions. Then create or update `docs/functional-completion-matrix.md`. Include every existing UI action and each documented feature. Do not rewrite the UI from scratch.

## Step 2 — Build the truth table of behavior

For every module, trace the complete path:

`UI control → client/server boundary → validation → authorization → DB query/mutation → related writes/audit → response → UI state refresh → persisted state after reload`.

Mark each item `Not inspected`, `Missing`, `Partially implemented`, `Implemented — unverified`, `Verified — passing`, `Blocked`, or `Out of scope`. Include test names/commands/results or reproducible manual steps. A page rendering, a mocked response or a click that produces a toast is not proof of completion.

## Step 3 — Complete the actual documented VRAP modules

Check and repair every relevant sub-feature, retaining the existing design:

1. **Sign-in/roles:** migrate the demonstration persona selector to Supabase Auth or safely configured fictional demo users; enforce trusted role assignment, session persistence/expiry, server-side protections and RLS. Roles: Administrator, Reviewer, Approver, Vendor Representative. A vendor representative can access only assigned vendor records/assessment and permitted own follow-up items.
2. **Dashboard:** portfolio counts, risk-tier view, evidence freshness/attention, resilience watch, priority queue, recent activity, reassessments and overdue actions must be calculated from live, authorized DB data and reconcile with source records.
3. **Vendor register/intake:** search by name/category, filters by inherent-risk tier and lifecycle status, create/edit vendor, owner/contact, location/category, exposure factors, personal-data/AI flags, notes, save/error states, optional initial-assessment creation and all linked views.
4. **Service dependencies:** map/unmap vendors to existing business services; support primary/partial/backup, concentration where known, service criticality and consistent relationships. The current SOP says service-catalogue administration is not exposed on the service page; don't invent unrelated scope.
5. **Assessments/questionnaires:** issue initial/follow-up assessments, template/version, due date, question ordering/required rules, answers yes/partial/no/N/A, weighted questions as implemented, comments, evidence links, completion validation, submit to review, status transitions and version history.
6. **Evidence register:** metadata only unless scope is explicitly expanded: title/type/filename reference/owner/valid-until, answer links, submitted/verified/rejected/clarification-requested status, reviewer notes, stale/expired calculation, data refresh. The SOP flags a potentially missing reviewer-note edit field; inspect and fix if still missing. Never pretend the metadata filename is an uploaded file.
7. **Scoring:** use the documented provisional inherent weights: service criticality 30%, data sensitivity 25%, system access/integration 20%, dependency/concentration 15%, geography 10%. Inspect the current scoring implementation and compare it with source docs. Inputs are 1–5; dependency/concentration comes from mapped services. Verify range checks, weight total, factor explanations, normalization, exact threshold boundaries, weighted questionnaire/control effectiveness, residual-risk view and evidence confidence. Do not invent an undocumented formula silently: record an illustrative/provisional decision in `docs/risk-scoring.md` and test it. Missing/expired evidence reduces confidence; it does not automatically prove control failure. No automated decisions or compliance claims.
8. **Resilience:** continuity-plan status, last exercise date/outcome, RTO and notes/gaps, with a separate readiness score/status. Test missing plan, absent/old/failed exercise, missing RTO and good/recent exercise. Do not merge readiness into cyber residual risk.
9. **Findings/actions:** severity-rated findings, impact and state; actions with owner/due date/status, overdue calculation, permitted vendor status updates and consistency across register/vendor/dashboard. Verify authorization and audit.
10. **Exceptions:** proposal rationale, compensating controls, expiry, approver/admin activation/retirement, expiry state, register/vendor visibility and history. Prevent wrong-role decisions and preserve historical assessment/score records.
11. **Reviewer and approver workflow:** reviewer rationale/recommendation/send-for-decision; explicit approver decision of approved/conditional/on-hold/rejected, required rationale/conditions, reassessment horizon/date and decision history. Confirm a conditional approval creates exactly the correct follow-up action without duplicates.
12. **Reassessment:** trigger from a stated reason such as incident/evidence expiry/material change; create a new version; preserve prior answers and decisions; display reason and next due date consistently.
13. **Reports/audit/status:** role-scoped portfolio summary and printable vendor summary; correct current assessment, resilience, evidence-attention and reassessment data; truthful audit trail for submissions/reviews/decisions/material changes; vendor representatives cannot access portfolio reports or the exception register; status page distinguishes planned from implemented and verified.

## Step 4 — Follow the SOP demonstration end to end

Use only fictional seed data. Make this exact journey work:

1. Administrator signs in and reviews dashboard.
2. Open `Nimbus Cloud Hosting`, inspect inherent factors, its supported service(s), dependency mapping and evidence freshness.
3. Open the documented Nimbus assessment version 2; inspect question responses, evidence links, score explanations and separate resilience readiness.
4. Sign in as Reviewer; review evidence, edit/record review notes if supported by policy, write rationale and submit recommendation.
5. Sign in as Approver; record decision and reassessment horizon; verify any conditional follow-up action, owner, due date and history.
6. Sign in as Vendor Representative; verify the assigned Nimbus view only and test cross-vendor ID tampering is rejected.
7. Sign in as an authorized internal user; inspect reports, activity/audit history and project status.

If demo users must be seeded in Supabase Auth, provide a safe setup command/instruction and use development-only synthetic identities. Never commit passwords or credentials.

## Step 5 — Security, Supabase, and data integrity

Use the appropriate authenticated Supabase clients with the current official Next.js/Supabase SSR patterns. Reuse the current Drizzle/data-access architecture if sound, but choose one clear model and explain any retained direct-DB operations. Direct database connections may not inherit a caller's RLS context; independently enforce authorization if those remain.

Every user-exposed table needs appropriate RLS and least-privilege grants/policies. Test positive and negative `SELECT`, `INSERT`, `UPDATE`, and `DELETE` paths. Test wrong-role actions, unassigned vendor IDs, role escalation, altered foreign keys, invalid assessment states and audit tampering. Keep service/secret keys server-only, never `NEXT_PUBLIC_*`. Migrations must be version controlled in `supabase/migrations/`, reviewed and repeatable. Test schema changes in isolated development before any remote operation. No evidence uploads are needed for the documented MVP; use metadata only unless separately approved.

## Step 6 — Test, fix, and repeat

Use existing test tooling if appropriate. Avoid installing overlapping frameworks without a reason. Add unit tests for scoring/validation/state transitions/date rules; integration/database tests for mutations and RLS; browser/E2E tests for the complete workflow. Test not only success but validation failures, duplicate submissions, stale/expired evidence, missing required answers, exception expiry, overdue actions, invalid state transitions, unauthorized access and reload persistence.

Run the scripts that actually exist, then ensure the project has Bun-invoked scripts for type-check, lint, test and build as needed. Expected verification includes:

- `bun install --frozen-lockfile`
- type-check
- lint
- unit tests
- database/migration tests
- RLS authorization tests
- the complete browser/E2E walkthrough
- production build

Do not claim a check passed unless you executed it and observed success. If an external MCP, credential or browser test is unavailable, record a precise `Blocked` item, complete safe local work, and describe the exact remaining verification step. Never disable RLS or weaken tests to make the suite green.

After each coherent feature slice, review `git diff`, run targeted tests, update `docs/functional-completion-matrix.md`, then continue with the next incomplete item. Do not stop after the audit, first build, or first successful module.

## Step 7 — Deliver an evidence-based handover

Update README and relevant docs to reflect the actual Supabase + Bun setup. Add/update `docs/architecture.md`, `docs/risk-scoring.md`, `docs/testing.md`, and `docs/functional-completion-matrix.md` as appropriate. Keep `.env.example` placeholder-only and ensure docs do not claim planned functionality exists.

The final report must distinguish `Verified — passing`, `Implemented — unverified`, `Partially implemented`, `Blocked`, and `Out of scope`; list changed routes/components/server actions/migrations; report actual commands/tests and results; describe RLS coverage and gaps; summarize MCP actions without exposing secrets; and state the exact next task. Do not use the historical “60% complete” estimate as current measured progress.

**Done means the documented SOP journey works against Supabase-backed persistent state, each role sees and can change only what it is allowed to, score explanations match the centralized algorithm, history is preserved, all visible controls have real behavior, the matrix has evidence, and critical functional/security tests pass.**
