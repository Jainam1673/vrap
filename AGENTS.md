# VRAP — Persistent Agent Instructions

> **Mission:** Complete and verify the existing Vendor Risk Assessment Portal (VRAP) application end to end. This is an existing codebase, not a greenfield build. Preserve working behavior, inspect every current module, and close the gap between visible UI and real, authorized, persistent behavior.
>
> Keep this file at the repository root as exactly `AGENTS.md` for OpenCode. Read it before every task.

## 1. The objective: finish the existing application, do not rebuild it

The repository already contains a Next.js/React/TypeScript VRAP prototype with routes, seed data, a persona-selection demo sign-in, and documented modules for vendor intake, service dependencies, assessments, evidence, risk views, resilience, actions, exceptions, approvals, reports, audit activity, and project status.

Do not replace it with a starter, redesign the entire product, or create a parallel application. First inspect the actual repository, current Git state, UI, actions, data model, seeds, dependencies, tests, and runtime. Preserve good work. Make the smallest cohesive changes needed to make the real application reliable and fully functional. Change architecture only when justified by an observed problem or the agreed Supabase migration.

**The central measure of completion is a working end-to-end user journey, not a route count or a polished screenshot.** Every visible interactive control must do what it claims, with correct validation, authorization, database effects, refreshed UI state, audit behavior where relevant, failure handling, and tests.

The user has specified that **Supabase is the backend direction and Bun is mandatory; do not use npm, npx, yarn, pnpm, or a second package manager.**

## 2. Product and document source of truth

The following six documents were supplied for this project. Treat them as product requirements and historical evidence, not as proof that every feature works in the code. They may exist only in the user's original working context and may not be checked into the coding repository; do not repeatedly search for unavailable files or claim to have read them unless they are actually accessible. The essential requirements from them are summarized in this file and in `VRAP_FUNCTIONAL_COMPLETION_MATRIX.md` if the user has placed that matrix in the repository. Do not add academic documents with student identifiers to a public repository unless the user explicitly wants that.

1. `250104002016_VRAP_Minor_Project_Synopsis_Updated.docx` — primary description of the intended MVP, research questions/method, scoring dimensions, target architecture, scope, limitations, and evaluation plan.
2. `VRAP_Feature_Catalogue_and_SOP.docx` — the most concrete list of features described as present in the source and step-by-step operator workflow, Version 1.0 dated 30 October 2026. Use it as the module/acceptance checklist, while independently verifying each item in code and at runtime.
3. `250104002016_VRAP_Mid_Semester_Progress_Report_V1.docx` — recorded historical baseline, intended functional checks, work still outstanding, and project limitations. Its only recorded runtime check was startup plus `/login` rendering on 28 October 2026.
4. `250104002016_VRAP_Progress_Presentation.pptx` — restates the mid-semester status: project framing/design documented, local prototype available, end-to-end and role checks pending, user evaluation conditional on approval.
5. `250104002016_VRAP_TA1_Project_Presentation.pptx` — earlier summary of scope, assessment lifecycle, evaluation approach, and the local PostgreSQL/Drizzle baseline.
6. `VendorRiskAssessmentPortal_Minor_Project_Synopsis.docx` — earlier synopsis version. Use it as historical context only when it conflicts with the updated synopsis.

### Document precedence and interpretation

- The **current source code and reproducible test/runtime evidence** determine what is actually implemented and working.
- The **Feature Catalogue and SOP** define the concrete known module behaviors and demonstration path; its explicit limitations are gaps to resolve or consciously keep out of scope.
- The **updated synopsis** defines intended MVP scope and research framing.
- The **mid-semester report and progress deck** provide a dated, historical implementation/testing baseline, not current proof of completion.
- The **TA-I deck and original synopsis** are earlier descriptions; do not reintroduce obsolete decisions without a reason.
- The user's current engineering instructions override stale setup text in those documents: use Supabase as the target backend and Bun for all package commands.

Do not cite the old “approximately 60% complete” estimate as verified status. It was a student-reported estimate as of 27 October 2026. Build a new feature-by-feature status from actual inspection and test evidence.

### Project goals

VRAP connects a vendor to the business service(s) that depend on it; records questionnaire responses and evidence metadata; presents explainable inherent exposure, control effectiveness, residual cyber risk, evidence confidence, and separate resilience readiness; enables a human reviewer and approver to make traceable decisions; and tracks exceptions, remediation, monitoring, and reassessment.

The project is an academic MVP using fictional data. It is not a certified compliance engine or a production-ready enterprise GRC product. The code must never claim that a score proves compliance, guarantees recovery, or automatically approves a supplier.

## 3. Hard engineering rules

### Runtime and language

- Use the installed project's Next.js App Router, React, TypeScript, and TSX versions. Confirm exact versions from `package.json` and the lockfile.
- **Bun only:** use `bun`, `bun run`, `bunx`, `bun install`, and Bun-compatible scripts. Never use `npm`, `npx`, `yarn`, `pnpm`, `pnpx`, or `corepack` in commands, scripts, documentation, or CI.
- Commit `bun.lock`; use `bun install --frozen-lockfile` for reproducible CI/install verification. Do not keep multiple lockfiles. Inspect and migrate existing lockfiles carefully before removing obsolete ones.
- Application and business logic must be TypeScript/TSX. SQL migrations and SQL policy tests are intentional exceptions; JSON/JSONC, Markdown, CSS and configuration formats are fine where required.
- Use strict TypeScript and avoid `any`, ignored compiler errors, empty catch blocks, fake return values, and unsafe casts used to silence type errors.
- Do not upgrade major packages or swap UI libraries just for novelty. Add dependencies only when they solve a real need and fit the existing stack.

### Repository safety

- Inspect `git status` and the current diff before editing. Never overwrite unrelated or uncommitted user work.
- Do not run destructive seed scripts against shared or remote databases. Establish what each script deletes before executing it.
- Do not create a public GitHub repository, push to `main`, force-push, merge a PR, change repository permissions, or commit/push on the user's behalf unless that exact action has been requested.
- Never commit `.env`, `.env.local`, real credentials, Supabase tokens, production keys, private evidence files, or real supplier/personal data. Keep `.env.example` placeholder-only.
- Do not claim a test, migration, MCP action, deployment, security property, or user evaluation passed unless there is evidence for it.

### Production safety and permissions

A connected MCP provides capability, not blanket permission. Inspect first. Use the explicitly selected development Supabase project and Vercel Preview environment. Do not reset/drop a remote database, delete remote data/storage, weaken policies, rotate/change secrets, change production environment, alter domains, or deploy to production without explicit user authorization. Never bypass an MCP's confirmation prompt.

## 4. The mandatory AI execution loop

For every nontrivial task, follow this loop and keep its outputs current:

1. **Inspect:** inspect the relevant UI and complete code path, data model, action/route, auth checks, related migrations, tests, and docs. Check the Git diff first.
2. **Define behavior:** write down the exact expected behavior, allowed roles, input rules, state transitions, data writes, UI refresh, audit effect, and failure cases before coding.
3. **Trace the vertical slice:** trace UI → client/server boundary → server action/route/service → authorization → database query/mutation → audit record (where applicable) → returned result → refreshed UI.
4. **Implement:** make a small, coherent, end-to-end change. Reuse the established patterns and domain logic.
5. **Prove it:** add/run tests for success and rejection cases; test against the intended development database where relevant. Do not treat source inspection as runtime verification.
6. **Review:** examine diff, authorization boundaries, data integrity, secret leakage, migration safety, accessibility, stale UI state and regressions.
7. **Record:** update `docs/functional-completion-matrix.md` with the test evidence and status. Continue to the next incomplete item; do not stop after producing a plan.

Never report a module complete solely because its route renders, its form submits, a mocked call succeeds, a row exists in seed data, or a screenshot looks correct.

## 5. First task in an existing-codebase session

Before making broad changes:

1. Read this file and all project docs relevant to the task.
2. Inspect `git status`, route tree, `package.json`, `bun.lock`, README, `.env.example`, `.gitignore`, tests, seed scripts, data-access layer, schemas, migrations, auth/session setup, server actions, API routes, scoring functions, and existing feature components.
3. Load the relevant installed Supabase, Supabase Postgres, Next.js, React, and Vercel skills for the particular work. Confirm they exist; do not claim to have loaded a missing skill.
4. Read the documentation matching the installed package versions. For Next.js, inspect the installed package documentation when available; for Supabase, use the installed skill and official docs/MCP.
5. Confirm the Supabase project reference and whether it is development/preview/production before querying or modifying it.
6. Run a non-destructive baseline: dependency install via Bun, existing lint/typecheck/tests/build scripts that exist, and local startup/route smoke checks as feasible. Record pre-existing failures distinctly.
7. Create or update `docs/functional-completion-matrix.md` from the acceptance matrix in Section 7. Inventory every route, link, button, menu action, form submission, filter, mutation, and server action discovered in source. Include anything not represented by the documents.
8. Start repairing actual incomplete behavior. Do not finish after the audit or wait for another prompt for routine implementation.

If database access, browser automation, secrets, or a tool is unavailable, continue safe work that can be completed locally and record the exact blocker. Never invent remote state.

## 6. Supabase architecture and migration guardrails

Supabase is the target for authentication and hosted PostgreSQL. Use the existing repository architecture where it is sound; do not replatform the whole application just to standardize it.

- Prefer a coherent user-scoped Supabase data-access pattern for normal application reads/writes so RLS evaluates the authenticated user's permissions.
- Integrate Supabase Auth using the supported `@supabase/ssr` patterns for the installed Next.js version. Use correct browser/server clients and the current session-refresh convention. Do not roll a custom password/session system.
- The previous local build used PostgreSQL and Drizzle ORM. Audit the current Drizzle schema, data-access methods, and dependencies. Decide which parts can be retained and which should move to Supabase client calls. Document any decision to keep Drizzle. Avoid duplicate data-access patterns or two sources of truth.
- **Important:** direct database connections/ORM calls with privileged database credentials may bypass the user's RLS context. If such calls remain, independently authorize each operation server-side, restrict the privilege, and test it. Do not assume Drizzle automatically enforces end-user RLS.
- Version all schema changes under `supabase/migrations/` using reviewed, ordered SQL migrations. A remote dashboard edit is not an adequate source of truth. Apply migrations to isolated/local development first; never apply an unreviewed migration to production.
- Enable RLS on every user-exposed table and define least-privilege policies for applicable operations. Test both allowed and denied paths for anon/authenticated users, all internal roles, and assigned/unassigned vendor representatives.
- Policies must derive identity, role and vendor assignment from trusted database-backed data or trusted claims—not browser-provided role fields. Users cannot elevate their own role or assign themselves to another vendor.
- Treat views, RPCs, security-definer functions, triggers, storage objects and privileged server operations as independent security boundaries; inspect current documentation for safe patterns.
- Use foreign keys, check constraints, uniqueness rules, intentional delete behavior, indexes and transactions where appropriate. Keep consistent timestamp handling and data types.
- Generate TypeScript database types from the agreed development schema using the project's installed workflow. Do not hand-edit generated files.
- Use deterministic fictional seed data. Avoid destructive reseeding unless the target is a confirmed disposable local/development database.
- Never expose Supabase secret/service-role keys in browser code, `NEXT_PUBLIC_*`, Git, logs, screenshots or error output. A publishable key is not authorization; RLS remains mandatory.
- If file uploads are out of scope, maintain metadata only. If explicitly implemented later, use a private bucket and prove object-level authorization; never make evidence public for convenience.

## 7. Functional completion matrix — every module must be traced and tested

Maintain `docs/functional-completion-matrix.md`. Create one row per module and sub-feature, then add rows for every additional visible control or mutation found in source. Suggested columns: feature ID, route/component, user story, roles allowed, relevant data objects, UI action, server entry point, authorization/RLS, state transition, audit effect, positive test, negative test, status, test evidence, remaining defect.

Use only these status labels:

- `Not inspected`
- `Missing`
- `Partially implemented`
- `Implemented — unverified`
- `Verified — passing`
- `Blocked` (state exact blocker and next step)
- `Out of scope` (state the document/user instruction that excludes it)

Do not call a feature complete until all required end-to-end and negative tests pass. The matrix is not a checkbox exercise: include test name/command/result or reproducible browser steps and evidence. Keep it synchronized throughout work.

### 7.1 Authentication, sessions and roles

Documented personas: Dhanraj Rana (Administrator), Chaitanya (Reviewer), Raj Jadav (Approver), and Jenil (Vendor Representative). The prior persona picker is a demonstration shortcut, not secure identity authentication. The target implementation should use real Supabase Auth, with intentionally configured fictional demo accounts if demo personas must remain.

Verify sign-in, sign-out, session refresh/expiry, direct navigation to protected routes, role assignment, role changes, disabled/missing profile handling, and forbidden server actions. Test each role; do not only hide navigation items. Vendor representatives must only access their assigned Nimbus/vendor assessment and permitted own follow-up records.

### 7.2 Dashboard

The SOP says dashboard signals include portfolio counts, inherent-risk tiers, evidence freshness/attention, resilience watch, priority review queue, recent audit activity, reassessments and overdue actions. Verify each metric derives from real authorized records, uses correct filters/status definitions, and links to the correct record. Test empty data, stale data, failures and role-specific visibility. Reconcile headline totals with source queries and reports.

### 7.3 Vendor register and intake

Verify listing, search by vendor name/category, filters by inherent tier and lifecycle status, profile creation, editing, owner/contact, location/category, notes, exposure fields, personal-data/AI flags, and the optional start-assessment flow. Check validation, duplicate/invalid inputs, failed saves, refresh persistence, authorization, and audit history where appropriate. Ensure newly created vendor records show up in details, filters, dashboard and report views.

### 7.4 Business-service catalogue and vendor dependencies

The SOP documents linking a vendor to existing business services, dependency type `primary` / `partial` / `backup`, concentration where known, service criticality and visible dependencies. It specifically says the services page is a dependency view and service-catalogue administration is not exposed there. Do not invent a service-admin screen unless necessary and approved; ensure mappings can be added/removed through documented entry points and that vendor/service detail views remain consistent. Test multiple vendors/services, duplicate mappings, deleting a mapping, invalid percentages, and dependency/concentration effects on the score.

### 7.5 Assessments and questionnaires

Verify initial and follow-up assessment creation, due date, questionnaire template/version, responses (`yes`, `partial`, `no`, `N/A`), weighted questions where implemented, comments, linked evidence, completion state, submit-for-review, review status, decision status and reassessment versioning. Test incomplete submission, invalid values, duplicate submissions, unauthorized assessment IDs, wrong-vendor access, resubmission and historical preservation. A reassessment must create a new version with a reason rather than silently overwrite a submitted/reviewed assessment.

### 7.6 Evidence register

The documented current scope is **metadata only**: title, type, filename/reference, owner, validity date, status, answer link and reviewer history. Verify add/edit where the UI supports it, answer linking, `submitted`, `verified`, `rejected` and `clarification requested` states, reviewer notes, stale/expired calculation, and evidence-needed dashboard signals. The SOP explicitly flags an existing gap: reviewer notes are shown but the current form has no note-edit field. Inspect whether this is still true; if so, implement safe note editing with role checks, persistence and audit history. Do not call a filename an upload or claim secure file storage. Treat actual uploads as out of scope unless the user expands scope.

### 7.7 Explainable risk scoring

Use the documented illustrative inherent-risk dimensions and weights:

| Factor | Weight |
|---|---:|
| Service criticality | 30% |
| Data sensitivity | 25% |
| System access/integration | 20% |
| Dependency/concentration | 15% |
| Geographic exposure | 10% |

The SOP says input ratings use a 1–5 scale for relevant exposure fields, with dependency/concentration derived from mapped services. Inspect `src/lib/scoring.ts` or the equivalent current scoring implementation and compare it with the documents. Verify the weights sum to 100%, input/range validation, normalization, threshold boundaries, factor breakdowns, dependency derivation, questionnaire weighting, control-effectiveness view, residual-risk view and evidence-confidence view.

The exact combined residual-risk/control formula and all thresholds are provisional unless already explicitly defined in the current project sources. Do not silently invent or change them. If a rule is unspecified, record a short decision in `docs/risk-scoring.md`, clearly label the approach illustrative/provisional, test its boundaries and keep the calculation centralized. Missing/expired evidence lowers confidence; it does not automatically prove the underlying control failed. No score automatically approves/rejects a vendor or certifies compliance. Display explanations consistent with the actual inputs and algorithm.

### 7.8 Resilience readiness

Verify the vendor profile supports continuity-plan status, last exercise date, outcome, RTO, notes and identified gaps, and that the readiness status/score is derived consistently and displayed separately from cyber residual risk. Test absent plan, missing exercise, old exercise, failed exercise, absent/invalid RTO and strong/recent exercise cases. Do not imply that a written plan guarantees recovery. Do not invent a hidden composite formula; document any unspecified readiness formula as provisional.

### 7.9 Findings and remediation actions

Verify finding creation, title/description, severity, impact, state, vendor/assessment links, action creation, owner, due date, status (`open`, `in progress`, `done` or the actual agreed enum), overdue calculation, reopen/complete transitions and history. Test unauthorized creation/editing, invalid owner, past due dates where relevant, persistence after refresh and consistency between vendor detail, action register and dashboard. The vendor representative may update only the allowed status of assigned own follow-up items; they must not arbitrarily create, reassign or close another party's actions.

### 7.10 Exceptions

Verify proposal fields including rationale, compensating controls and expiry; proposer; review/activation/retirement permissions; expiry-state calculation; vendor-profile and register visibility; and history. Test missing rationale/controls/expiry, expired exceptions, wrong-role approval, repeat activation and retirement. An exception must not silently delete findings, rewrite historical risk, or grant unrelated permissions.

### 7.11 Reviewer recommendation, approver decision and reassessment

Verify reviewer rationale and send-for-decision action; approver outcomes `approved`, `conditionally approved`, `on hold`, and `rejected`; required rationale; conditional approval conditions; reassessment horizon/date; decision history; and valid state transitions. The SOP documents that conditional approval should create a follow-up action automatically: verify that it actually creates one with the correct vendor/assessment, owner, due date and status and that duplicate requests cannot create duplicate actions. Only the Approver and explicitly permitted Administrator can decide. A reviewer cannot elevate themselves to approver.

Verify event-triggered reassessment for a reason such as incident, evidence expiry or material change. It must create a new assessment version, preserve previous versions/decisions and capture the trigger reason. Check next reassessment date calculation, timezone/date boundaries and consistency in vendor, dashboard and report views.

### 7.12 Reports, audit trail and project status

Verify role-scoped portfolio risk summary and per-vendor printable summary, latest assessment state, resilience, evidence attention and reassessment date. Vendor representatives must not access portfolio reports or the exceptions register according to the SOP. Test reports against the underlying DB results, filters, empty states and access denials. Verify audit trail entries for relevant submissions, evidence review, decisions and material changes. Ordinary users must not forge/edit/delete audit events. Project status must distinguish implementation status from verification evidence and planned research; do not mark a module complete just because a route exists.

### 7.13 Required demonstration path

Make the existing SOP's demonstration path work in sequence using fictional seeded data:

1. Administrator signs in and reviews dashboard.
2. Administrator opens `Nimbus Cloud Hosting`, inspects exposure factors, mapped business services and evidence freshness.
3. User opens `Nimbus` assessment version 2, checks question responses, evidence links, score explanations and separate resilience readiness.
4. Reviewer signs in, reviews evidence/status, records reviewer-note/rationale updates and sends a recommendation for decision.
5. Approver signs in, records a decision and reassessment horizon, then verifies conditional follow-up creation where applicable.
6. Vendor Representative signs in and can see only the assigned Nimbus assessment/responses and permitted own follow-up items.
7. Authorized internal role opens the reports, vendor/assessment activity trail and project status.

The seed may use the documented personas and Nimbus fixture, but all records must be synthetic. Make demo setup repeatable and safe; if real Supabase Auth is used, provide deterministic seed/setup instructions for demo accounts without committing passwords or credentials.

## 8. Cross-cutting end-to-end rules

For every visible route, table, form, filter, menu item, link, and button discovered in the actual source:

- Record its expected behavior and supported roles.
- Confirm the actual client/server entry point and database effect.
- Confirm input validation and authorization happen on the server/database, not only in UI code.
- Confirm success/failure messages truthfully reflect the result.
- Confirm mutation state is refreshed/revalidated and persisted after navigation/reload.
- Confirm concurrent/repeated submissions do not create duplicate or inconsistent records where relevant.
- Confirm changes are reflected consistently on related lists, details, dashboards, scoring, reports and audit history.
- Add a success-path test and at least one meaningful rejection/error-path test.
- If the action has no valid behavior, implement it or explicitly mark it Out of scope/remove misleading affordances; do not leave a decorative action silently broken.

Use real server mutations and database operations, not `setState` as fake persistence, hardcoded counts, fake success messages, arbitrary delays, mocked production code paths or in-memory replacements for the real Supabase integration.

## 9. Data model, versioning and audit

Reuse existing equivalent entities after inspecting the current schema. Do not create duplicate tables only to match suggested names. The model should correctly represent profiles/trusted roles/assignments, vendors, services, dependencies, questionnaires/versions, assessments, responses, evidence metadata and answer links, scoring inputs/output version, resilience records, findings, actions, exceptions, recommendations, decisions, reassessment triggers, and audit events.

Use database constraints and server validation together. Keep historical assessment/decision state interpretable. Use a transaction for related writes that must succeed/fail together. Audit events should capture actor, action, affected entity, timestamp, and sufficient change/rationale data without dumping unnecessary sensitive information. Never fabricate historical audit entries.

All evidence/vendor/person data must be fictional for this academic MVP. The target remains one organizational workspace; production-grade multi-tenant architecture is out of scope.

## 10. Testing requirements and proof of completion

First inspect existing scripts. Add missing scripts/framework configuration only where needed, then use them consistently with Bun. Do not assume scripts exist until confirmed.

Minimum automated verification before calling the MVP complete:

- `bun install --frozen-lockfile`
- Type check (prefer `bun run typecheck` if configured)
- Lint (prefer `bun run lint` if configured)
- Unit tests for scoring, status transitions, validation and date calculations
- Database migration verification from an empty disposable dev database
- Supabase RLS/policy tests for both allowed and denied access
- Integration tests for all critical mutations
- Browser/e2e tests for the complete Administrator → Vendor Representative → Reviewer → Approver demonstration path
- Production build using the project's existing script

Use the project's test framework or appropriate Bun-compatible tools (for example, Vitest and Playwright if suitable) rather than installing multiple overlapping test frameworks. Where external service/browser test execution is unavailable, separate code-level tests from unverified behavior and document exact manual steps needed.

Critical test scenarios include:

- User is not authenticated; expired/missing session; role/profile missing.
- Vendor representative changes IDs to view another vendor, submits wrong-vendor assessment, changes their role, or attempts reviewer/approver action.
- Reviewer attempts approver-only decision.
- Assessment submit with unanswered required questions; duplicate submission; reassessment preserves prior version.
- Evidence current/stale/expired, all review states, wrong-answer linking, unauthorized note editing.
- Minimum/maximum/invalid/missing risk values; exact band thresholds; total weight check; N/A/question weighting; explanation reproduces score.
- Resilience absent/untested/failed/recent exercise cases.
- Conditional approval creates exactly the intended follow-up; exceptions expire and history stays accurate.
- Overdue action/date boundaries and report/dashboard consistency.
- RLS insert/update/delete policies as well as select policies.

If an external dependency prevents a test, do not fabricate success or weaken security. Record `Blocked`, the error, what was still verified, and the next concrete verification step.

## 11. Vercel, GitHub and MCP usage

### GitHub MCP

Use it for repo/branch/PR information and only explicitly authorized actions. Review diff and test status before proposing changes. Never expose secrets or real user/supplier information in issues, commits or PRs.

### Supabase MCP

Verify project reference and environment first. Prefer read-only schema/policy inspection during audit. Use local/development for migration testing. Keep migrations in Git. Before applying remote changes, read the entire SQL, evaluate side effects and ensure it corresponds to a reviewed migration. No production destructive operation without explicit authorization.

### Vercel MCP

Inspect settings, preview deployments and logs as needed. Keep Preview on a development/test Supabase project and synthetic data. A successful Vercel build does not prove database workflow correctness. Do not alter production secrets/domains/promote production without explicit authorization.

Never place a user's private uploaded synopsis/report/presentation or private project credentials into the public repository. If project docs are copied into the repository, review whether they are intended for public release and remove irrelevant personal/academic identifiers. This `AGENTS.md` itself should be safe for the intended public repo.

## 12. Documentation to maintain

Create or update these only when useful, without duplicating the whole root instruction file:

- `docs/functional-completion-matrix.md` — every feature/control, roles, tested path, current status and evidence.
- `docs/risk-scoring.md` — formula, provisional assumptions, normalization, thresholds and examples.
- `docs/architecture.md` — actual frontend/server/Supabase data path, auth, RLS and migration approach.
- `docs/testing.md` — reproducible commands, database fixtures, test boundaries and manual acceptance walkthrough.
- `README.md` and `.env.example` — accurate setup using Bun and Supabase placeholders only.

Keep docs aligned with current source. Do not document planned functionality as implemented.

## 13. Required execution and final report

Do not stop after a broad audit, architecture proposal, task checklist, or first successful build. Continue through the highest-priority incomplete modules, testing each vertical slice, until the full documented MVP is verified or a specific external blocker prevents progress. Avoid one huge risky rewrite: work module by module, rerun checks, and maintain the matrix.

At the end of a work session, report:

1. Modules completed and actually verified.
2. Modules partially implemented, unverified, blocked, or explicitly out of scope.
3. Specific routes/components/server actions/migrations changed.
4. Tests/commands actually run and their exact outcomes.
5. Security/RLS coverage and any missing negative tests.
6. Supabase/Vercel MCP actions performed (environment specified, no secrets echoed).
7. Exact next item to continue with.

**Priority order:** existing behavior preserved → correct data integrity → server authorization/RLS → complete full-stack workflows → tests/evidence → accessibility/error handling → visual polish → future extensions.

A green build is necessary but not sufficient. The definition of done is that the user can complete the documented SOP demonstration from login to reporting with real Supabase-backed state, correct role boundaries, accurate scoring/explanations, preserved history, and passing functional/security tests.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
