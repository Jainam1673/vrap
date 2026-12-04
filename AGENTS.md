# VRAP — Agent Engineering Instructions

> **Purpose:** This file is the always-on engineering contract for every AI coding agent working on the Vendor Risk Assessment Portal (VRAP). Follow it before making code, database, GitHub, or deployment changes.
>
> **Repository filename:** Keep this file named exactly `AGENTS.md` at the repository root. OpenCode discovers this filename. Do not rename it to `AGENTS.MD`.

## 1. Mission and definition of done

Build VRAP into a reliable, auditable web prototype for third-party cybersecurity risk assessment and operational resilience. VRAP connects vendor profiles, business-service dependencies, assessment responses, evidence metadata, transparent risk calculations, resilience readiness, human decisions, exceptions, remediation, reassessment, and reporting.

This is an academic MVP, not a production-certified GRC platform. Prioritize a correct and demonstrable end-to-end workflow over adding more disconnected screens. A UI feature is not complete merely because a route or form exists.

A change is complete only when:

1. It fits the existing repository architecture and the agreed scope.
2. Authorization is enforced server-side and by database policies where applicable.
3. Validation and failure states are handled, including unauthorized and invalid requests.
4. Relevant automated tests are added or updated and pass.
5. Type-checking, linting, tests, and production build pass, or any blocker is reported honestly.
6. Database changes have a reproducible migration and appropriate RLS tests.
7. Documentation and environment examples reflect the actual implementation.
8. The final response states what changed, what was tested, the results, and any known gaps. Never claim a test, deployment, migration, or security property that was not verified.

## 2. Rules that must not be broken

- **Bun is mandatory.** Use Bun as the package manager and command runner. Never use `npm`, `npx`, `yarn`, `pnpm`, `pnpx`, or `corepack` in commands, scripts, documentation, or CI. Use `bun`, `bun run`, `bunx`, and `bun install` instead.
- Commit `bun.lock`. Use `bun install --frozen-lockfile` in CI and for reproducible installs. Do not introduce a second package-manager lockfile. Inspect and carefully migrate any existing lockfiles before removing them.
- Application and business-logic code must be TypeScript/TSX. Plain SQL is an intentional exception for Supabase database migrations and database tests; JSON/JSONC, Markdown, CSS, and configuration formats are also valid where required. Do not create new application logic in JavaScript.
- Use the existing Next.js App Router, React, and TypeScript architecture unless repository inspection proves that a change is necessary. Do not rewrite the application just to make it look new.
- Supabase is the target backend: Supabase Auth, Supabase-hosted PostgreSQL, RLS, and private Supabase Storage if/when file upload is implemented.
- **Never expose Supabase secret/service-role keys in browser code, client bundles, `NEXT_PUBLIC_*` variables, test fixtures, Git history, screenshots, logs, or documentation.** Prefer user-scoped clients and RLS. A publishable key is designed to be public, but it is not authorization; RLS remains mandatory.
- Do not commit real `.env` files, credentials, access tokens, private keys, real vendor evidence, or real personal/supplier-sensitive data. Use fictional synthetic records only.
- Never bypass a security issue by disabling RLS, weakening role checks, making a bucket public, or using a privileged key in a normal user request.
- Never perform destructive or production-impacting actions—such as dropping/resetting a remote database, deleting storage, changing production environment variables, changing domains, or deploying to production—without explicit user authorization. A connected MCP is powerful access, not permission to take every possible action.
- Do not push to `main`, force-push, create a public repository, open/merge PRs, or publish a production deployment unless the user has explicitly requested that specific action.
- Do not fabricate completed work, application data, evaluation results, audit events, or test results.

## 3. Project context and source of truth

### Product problem

Vendor and supplier assurance records can be fragmented across questionnaires, evidence folders, contracts, service maps, continuity plans, approvals, and follow-up actions. VRAP should link those records so reviewers can understand a supplier's business impact, whether evidence is current, why a decision was made, what actions are outstanding, and when reassessment is due.

### Core product principles

- Evidence-led, traceable assessment rather than checkbox-only compliance.
- Business-service dependencies and vendor concentration matter when prioritizing reviews.
- Explainability is required: show risk factors, values, weights, freshness, and the reason for a band/score.
- Inherent exposure, control effectiveness, residual cyber risk, evidence confidence, and resilience readiness are different concepts. Do not collapse them into one opaque score.
- All risk acceptance, approval, rejection, and exception decisions remain human decisions. A score must never approve a supplier automatically or claim legal/regulatory compliance.
- The MVP uses one organizational workspace and a small fictional vendor population.

### Documentation status

The project documents describe an existing local prototype using Next.js 16, React 19, TypeScript 5.9, PostgreSQL, and Drizzle ORM, with fictional seed data and routes for dashboard, vendor register, assessments, services, actions, exceptions, reports, and project status. The documentation only confirms that the local server started and the `/login` page rendered during the October 2026 mid-semester check; it does **not** establish that all workflows, scoring, role boundaries, security, or evaluation have been verified.

The initial synopsis mentioned Django, while the updated synopsis and progress report describe the current Next.js/React/TypeScript stack. Follow the actual repository and the updated implementation plan, not the outdated Django proposal.

Before coding, inspect the real repository. These instructions are a product/engineering baseline, not a claim that the current source code has a particular structure. Current code, tests, migrations, package versions, and verified runtime behavior determine what actually exists.

### MVP scope

Build and verify:

1. Authentication and role-aware application access.
2. Vendor inventory, intake, ownership, criticality, data sensitivity, system access, and notes.
3. Business-service catalogue and vendor-to-service dependency mapping, including dependency type and concentration where supported.
4. Assessment creation, due dates, versioning, questionnaire templates, responses, comments, and review status.
5. Evidence register and metadata, evidence-to-response links, review status, validity/freshness, and reviewer rationale.
6. Explainable inherent-risk calculation, control-effectiveness view, residual-risk decision aid, and evidence-confidence indication.
7. Separate resilience records: continuity plan, last exercise/date/outcome, recovery objectives (including RTO where provided), gaps, and readiness indication.
8. Findings, owners, severity, due dates, remediation actions, and overdue states.
9. Time-limited risk exceptions, rationale, compensating controls, approver outcome, and expiry/retirement.
10. Reviewer recommendation, approver's human decision, decision rationale/history, reassessment date, and material-change/incident-triggered reassessment.
11. Dashboard/priority queue, vendor/assessment summaries, relevant activity history, and printable/exportable reports where feasible.
12. Automated tests and a reproducible walkthrough using synthetic data.

### Explicitly out of scope for the MVP

Do not expand the MVP into production-grade multi-tenancy, external procurement or identity integrations, live threat-intelligence feeds, automated legal/compliance decisions, AI-generated approvals, complete incident-response orchestration, or full AI-governance/privacy-assessment modules. Vendor AI-use and personal-data flags may remain as screening fields. Dedicated AI governance/privacy modules are future work, not hidden partially implemented features.

## 4. Mandatory first-run workflow for agents

At the beginning of a task:

1. Read this `AGENTS.md` and inspect `git status`; preserve unrelated/uncommitted user work.
2. Inspect `package.json`, `bun.lock`, Next.js/React/TypeScript versions, scripts, the directory tree, environment examples, README, `.gitignore`, existing Supabase configuration/migrations, schema, seed data, authentication setup, server actions/route handlers, data-access functions, scoring code, and tests.
3. Read the relevant **installed-version** Next.js documentation under `node_modules/next/dist/docs/` before changing Next.js behavior. Search its `llms.txt` if available. Do not rely on remembered APIs when the installed docs can answer the question. Preserve Next.js-managed instructions between `<!-- BEGIN:nextjs-agent-rules -->` and `<!-- END:nextjs-agent-rules -->` if present; do not hand-edit or delete generated content in that block.
4. Load the relevant installed skills for the task (especially Supabase for any database/auth/RLS/storage work, Supabase Postgres best practices for schema/query/RLS work, and Vercel/Next.js/React skills for frontend, performance, or deployment work). If expected skills are missing, report that and use the official documentation; do not pretend a skill was loaded.
5. If connected, use Supabase MCP first for read-only inspection of the intended development project and/or official Supabase documentation. Use GitHub MCP for repository state when relevant and Vercel MCP for project/deployment/log inspection when relevant. Verify tool results; never infer project identity solely from a project display name if a project ref is available.
6. Write a short implementation plan for multi-file, database, security, migration, or architecture tasks. Identify files and tests to touch before large changes.
7. Make the smallest coherent change that solves the task. Do not replace a working subsystem or introduce a new library without explaining why it is needed.
8. Run relevant checks and review the final diff for secrets, accidental lockfile churn, destructive changes, TODO-only implementations, and unrelated formatting.

Do not ask the user to restate information already contained in this file or repository. If a detail is genuinely unresolved and materially affects security, data integrity, scope, cost, or a production change, stop before that irreversible action and ask for approval. For routine implementation details, choose a conservative, documented default and proceed.

## 5. Technology and TypeScript standards

- Next.js App Router; React; strict TypeScript; Bun.
- Prefer Server Components for read-only rendering and data loading. Add `'use client'` only for necessary browser interaction, local state, or browser-only APIs. Keep privileged operations and secrets on the server.
- Follow the exact API conventions of the installed Next.js version. Do not copy examples for a different major/minor version without verifying compatibility.
- Keep TypeScript strict. Do not use `any` to silence errors, broad unsafe casts, `@ts-ignore`, or disabled lint rules without a documented reason. Parse and validate untrusted inputs at system boundaries.
- Use Zod or the existing validation library for server-action/route input schemas if appropriate; inspect current dependencies before adding a duplicate validation library.
- Use clear separation between UI/presentation, domain logic, data access, and auth/authorization. Keep scoring logic pure and separately testable. Avoid giant components and files that mix database operations, authorization, scoring, and UI.
- Use async/await consistently and handle database errors explicitly. Do not swallow errors or return fabricated success objects.
- Use semantic HTML, accessible labels, keyboard interaction, visible loading/empty/error states, and responsive layouts.
- Do not add animations or UI libraries merely for decoration. Preserve the existing design system and conventions unless the task specifically calls for redesign.
- Keep server/client boundaries explicit. Do not import server-only modules, database credentials, secret keys, or Node-only code into a Client Component.
- Prefer stable IDs and database constraints over relying only on client-side validation.

## 6. Bun-only package and command policy

Use these patterns:

```sh
bun --version
bun install
bun install --frozen-lockfile
bun run dev
bun run build
bun run lint
bun run typecheck
bun test
bunx <tool> <args...>
```

These are command patterns, not a claim that all scripts already exist. Inspect `package.json`. If `lint`, `typecheck`, test, or other needed scripts are missing, add appropriate scripts based on the existing tools and document the choice.

- Use `bun add <package>` / `bun add -d <package>` to add dependencies and `bun remove <package>` to remove them.
- Use `bunx` instead of `npx` for compatible one-off CLIs. Verify that a tool supports Bun; don't replace a failed command with npm.
- Do not use npm commands even in copied documentation or GitHub Actions. Translate commands to Bun equivalents or explain why a particular third-party tool has an unavoidable non-Bun prerequisite before proceeding.
- Keep the `packageManager` field aligned with the Bun version chosen for the repository if the project uses that field.
- Do not commit generated `node_modules`, `.next`, build output, secrets, or local database state.
- Commit the current text lockfile `bun.lock`. Do not maintain `package-lock.json`, `yarn.lock`, or `pnpm-lock.yaml` alongside it after a verified migration.
- CI must install with `bun install --frozen-lockfile` and run the project's checks via Bun.
- Bun is the required package manager and script runner. Do not assume every Next.js production process must execute inside Bun's runtime; use the framework's supported runtime/deployment model while invoking project scripts through Bun.

## 7. Supabase architecture and data access

### Preferred target

Use Supabase Auth, Supabase-hosted PostgreSQL, the official `@supabase/supabase-js` client and `@supabase/ssr` for the Next.js App Router. Use cookie-aware server clients following current Supabase guidance. Use the public publishable key only where intended; all user data access must be authorization-aware and constrained by RLS.

Expected environment variables (the actual names must match the installed/current Supabase setup and repository):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Any privileged secret key required by a narrowly scoped server-only administrative task must be server-only, unprefixed with `NEXT_PUBLIC_`, documented in `.env.example` by name only, and never used for ordinary end-user CRUD.

Never print secret values. A `.env.example` contains placeholders only. Do not request that the user paste secrets into chat or commit them to Git. Use the platform's secret/environment-variable UI or a local ignored `.env.local` for values.

### Existing Drizzle code

The documented prototype uses Drizzle ORM, so inspect how much existing functionality depends on it before changing the data layer. Target a single clear data-access pattern; do not create two competing systems for the same entities.

Preferred target for application user traffic: Supabase JS through authenticated, user-scoped clients, with RLS enforcing access. Do not assume a privileged PostgreSQL connection used by Drizzle automatically honors the end user's Supabase JWT/RLS context. If retaining Drizzle for a specific server-side use case, document the reason, authorize every operation server-side, and prove the security model in tests. Migrate incrementally and remove unused Drizzle code/dependencies only after equivalent behavior and migration coverage exist.

### Database migrations and generated types

- Make schema changes reproducible and reviewable under `supabase/migrations/` using timestamped SQL migrations, following the current Supabase CLI workflow.
- Migrations—not ad hoc SQL run in a dashboard or through MCP—are the source of truth for schema changes. A remote migration must correspond to a reviewed migration in Git.
- Treat SQL migrations and SQL policy tests as valid, intentional exceptions to the TypeScript-only application-code rule.
- Generate TypeScript database types from the correct development schema when useful. Do not manually edit generated output; regenerate it after schema changes and commit it if it is part of the chosen workflow.
- Include foreign keys, check constraints, uniqueness constraints, deliberate delete behavior, and indexes based on real query/policy patterns. Use UTC timestamps and consistent naming.
- Do not put secrets or sensitive customer data in seed SQL. Seed only fictional, deterministic data and make destructive reseeding behavior explicit.
- Do not use remote schema introspection as a substitute for version-controlled migrations.

### RLS is mandatory

For every table exposed through the Supabase Data API or otherwise reachable by application users:

1. Enable RLS.
2. Define explicit grants and policies for the required operations. Default to deny; add only the minimum needed permissions.
3. Test `SELECT`, `INSERT`, `UPDATE`, and `DELETE` where relevant for `anon`, authenticated users, each internal role, and vendor representatives.
4. Prove both allowed and denied paths, including attempts to change IDs or access another vendor's records.
5. Apply equivalent authorization to storage objects if/when uploads are introduced.
6. Treat views, functions, RPCs, triggers, and service-role operations as separate security boundaries. Do not assume a view automatically preserves RLS; consult current Supabase docs and use safe view/function settings.

Policies must rely on trusted database-backed role/assignment information or trusted JWT claims—not on a role sent by the browser. Do not let users edit their own privileged role or vendor assignment. Avoid RLS policy recursion; use carefully constrained helper functions only if the current Supabase skill/docs recommend them.

Normal user workflows should use the authenticated user's context so RLS applies. If a service-role/secret key is genuinely needed for an admin-only operation, keep it server-only, independently verify the requesting user's permission before use, minimize the code path, and add tests. Never send the service-role key or its output to a client.

### Supabase MCP safety

- Prefer a Supabase MCP connection scoped to the specific development project and read-only during discovery/audit. Limit enabled feature groups to what the current task needs.
- First inspect the target project/ref and environment. Do not change an unknown project.
- Use MCP for current documentation, inspection, diagnostics, and authorized development operations. Do not make undocumented schema edits directly through MCP or the SQL editor.
- Before any non-read-only remote database action, inspect the complete migration and its impact. Apply to local/development first and run tests. Ask before destructive or production-impacting actions, especially `DROP`, reset, delete, data backfill with possible loss, or changes to production policies.
- Never bypass available confirmation/elicitation prompts. Do not configure the MCP URL to skip SQL or cost confirmations for this project.

## 8. Authentication, roles, and authorization

The documented demonstration personas are Administrator, Reviewer, Approver, and Vendor Representative. The existing persona picker is a demo convenience and is not production authentication. Replace identity selection as the sole access-control mechanism with Supabase Auth and verified sessions. For a demo, use dedicated fictional demo users in a development project; do not hardcode identities as trusted proof of a role.

The intended responsibility split is:

- **Administrator:** manage the prototype workspace and perform permitted administrative tasks.
- **Reviewer:** register vendors, map services, review assessments/evidence, maintain resilience details, write rationale, create findings/actions, and submit recommendations.
- **Approver:** make and record final assessment decisions and decide proposed exceptions.
- **Vendor Representative:** access only assigned assessment(s), submit permitted questionnaire/evidence metadata, and update only permitted assigned follow-up records.

Before implementing or changing any role action, inspect the current role matrix and encode it in server-side authorization helpers plus RLS policies. Hiding a link or button is not authorization. Validate ownership, assignment, record status, and allowed transitions at mutation time.

For Next.js + Supabase SSR:

- Follow the current `@supabase/ssr` server/browser client pattern from the installed skill/docs.
- Verify the user/session server-side for protected operations. Do not rely only on client state or a session read that does not validate claims as required by current Supabase guidance.
- Use the current Next.js request interception convention supported by the installed framework version; do not blindly copy stale `middleware.ts`/`proxy.ts` examples.
- Protect against missing/expired sessions, open redirects, CSRF risks appropriate to the chosen action mechanism, and unauthorized server actions.
- Use secure cookie/session defaults from the official integration. Never roll a custom password/session system.

## 9. VRAP domain and data integrity

Reuse equivalent existing entities after the initial schema audit; don't create duplicate tables solely to match these suggested names. The model should represent these concepts explicitly:

- user/profile and trusted role/vendor assignment;
- vendors and responsible owners;
- business services;
- vendor-service dependencies and dependency/concentration metadata;
- questionnaire templates/versions and versioned assessments;
- assessment questions/responses and review comments;
- evidence metadata and links between evidence and the response(s) it supports;
- inherent-risk factors/score breakdowns and recorded score/calculation version;
- control findings and residual-risk context;
- a separate resilience assessment/readiness record;
- findings, remediation actions, and due dates;
- exceptions with rationale, compensating controls, proposer/approver, expiry, and state;
- reviewer recommendations and approver decisions;
- reassessment triggers and assessment-version history;
- audit events for sensitive state transitions.

Use foreign keys and transactions where multiple writes must succeed or fail together. Prevent invalid combinations through database constraints and server validation where practical. For example, a response must belong to the right assessment/version; a decision must reference the assessment it decided; and a vendor user must not attach a record belonging to a different vendor.

Do not destructively overwrite an assessment version once it is submitted/reviewed. Create a new version for reassessment, preserve the reason, and retain the prior review/decision history. A material change/incident can trigger a new review; it should not silently mutate history.

Audit history should record the actor, action, affected entity, timestamp, and sufficient changed-field/rationale metadata to support review without copying unnecessary sensitive data. Prevent normal clients from editing/deleting audit events. Do not invent audit entries for actions that did not occur.

### Evidence rules

The existing SOP describes evidence as **metadata only**: title/type, filename/reference, owner, validity date, link to an answer, review status, and freshness. A filename field is not an upload. Do not represent metadata-only records as safely stored files.

Until private uploads are deliberately implemented and tested, use synthetic metadata and make the limitation visible. If uploads are added, use a private bucket, narrow storage policies, authorization, content-type/size validation, safe filenames, appropriate malware-scanning strategy, signed downloads, and no public file URLs. Do not claim malware scanning or secure evidence storage unless it is actually implemented.

Evidence can be missing, stale, expired, submitted, verified, rejected, or awaiting clarification. Keep freshness/completeness confidence distinct from control truth: missing evidence is an assurance gap, not automatic proof that a control is absent. Require reviewer judgment where evidence is ambiguous.

## 10. Risk scoring and resilience rules

The project documents an illustrative inherent-risk weight model:

| Factor | Weight |
|---|---:|
| Service criticality | 30% |
| Data sensitivity | 25% |
| System access/integration | 20% |
| Dependency/concentration | 15% |
| Geographic exposure | 10% |
| **Total** | **100%** |

The source documents describe factor ratings on a 1–5 scale, but the weights and thresholds are provisional and do not establish a fully approved production formula. Before implementing or materially changing the aggregate formula, inspect the existing scoring code and the full project documents. If the exact formula or thresholds remain unspecified, propose and document them in an ADR or `docs/risk-scoring.md`, test boundary cases, make the weights/thresholds configurable where appropriate, and clearly label them as illustrative pending faculty/practitioner validation. Do not quietly invent an authoritative standard.

At minimum, test that:

- weights total 100%;
- each input is range-validated;
- missing/unknown values have an explicit policy rather than silently becoming zero;
- N/A questions are excluded or normalized according to a documented rule;
- score breakdowns are reproducible and explain the displayed score;
- risk bands use documented, tested boundaries;
- a control-effectiveness adjustment cannot produce impossible values;
- the UI does not describe the score as a certification or automatic approval.

Display inherent risk, controls/residual-risk view, evidence confidence, and resilience readiness separately. A future change to weights/formula must include versioning or otherwise preserve the interpretation of earlier decisions.

Resilience records may include continuity-plan presence/status, last test/exercise date and outcome, RTO, recovery notes, and known gaps. Do not claim the supplier can recover merely because a plan exists. Keep resilience readiness separate from the cyber-risk score and explain the basis for its status.

## 11. Workflow and state transitions

Keep the lifecycle coherent and validate each transition on the server. The intended path is:

1. Intake/classify vendor and map business services.
2. Issue an assessment with a due date and template/version.
3. Vendor representative completes only their assigned responses and permitted evidence metadata.
4. Reviewer validates evidence, examines scores/resilience, records rationale, and submits a recommendation.
5. Approver records an explicit decision (approved, conditional, on hold, rejected, or the agreed equivalent) with rationale and review horizon where relevant.
6. Conditional decisions/exceptions produce owned, due-dated follow-up; exceptions have compensating controls and expiry.
7. Monitor actions, evidence expiry, reassessment dates, incidents, and material-change triggers.
8. Create a new assessment version for reassessment or close/offboard the vendor using the defined policy.

Use finite, documented states and allowed transition rules. Reject out-of-order transitions and unauthorized status changes. In particular, a vendor representative must not self-approve, a reviewer must not silently impersonate the approver, and a score must not auto-decide a case.

## 12. UI and dashboard rules

- The dashboard is a triage view, not a substitute for the vendor record or review rationale.
- Show what needs attention: overdue assessments/actions, stale or expired evidence, high-priority vendors, resilience gaps, pending approvals, and reassessment due dates—only when backed by real queries.
- Every score/status badge must have a clear label or explanation; do not use color as the sole signal.
- Forms must surface validation errors and preserve safe user input when submission fails.
- Provide empty, loading, error, permission-denied, and success states. Do not show fake success while a server action is pending or has failed.
- Do not expose portfolio analytics, exception registers, unrelated vendors, or internal reviewer notes to supplier accounts unless the documented permission explicitly allows it.
- Reports must reflect authorized data and clearly identify synthetic/demo data where applicable.

## 13. Testing and verification

Tests must prove behavior, not just render routes. Add or update tests in the project’s chosen testing stack; prefer fast TypeScript unit tests with Bun for pure functions and use browser/integration/database tests for security-critical flows.

Minimum verification matrix before calling the MVP complete:

### Build and code quality

- `bun install --frozen-lockfile`
- `bun run typecheck`
- `bun run lint`
- `bun test` or the project's documented Bun-invoked test script
- `bun run build`

Only run commands that exist or first add/configure them. Report missing prerequisites rather than implying a command passed. Run targeted tests during development and the full applicable suite before finishing.

### Domain and lifecycle

- Vendor intake, service mapping, assessment issuance, response submission, review, recommendation, decision, conditional action, exception expiry, reassessment versioning, and summary/report path.
- Risk scoring: normal values, minimum/maximum values, invalid values, missing inputs, N/A, threshold edges, and explanation consistency.
- Evidence: stale/expired dates, status changes, response linkage, unauthorized modification, and safe failure cases.
- Resilience: missing plan, untested plan, failed/old exercise, missing RTO, and successful/recent exercise cases.
- Audit: sensitive actions create accurate history; forbidden clients cannot fabricate or alter events.

### Authorization/RLS

- `anon` cannot read or mutate protected records.
- A vendor representative cannot read another vendor's assessment, evidence metadata, action, or record by guessing/changing an ID.
- Vendor users cannot assign themselves to another vendor, change their role, or make reviewer/approver decisions.
- Reviewers cannot perform approver-only actions unless the role matrix explicitly grants it.
- Approvers cannot edit assessment responses unless explicitly allowed by policy.
- Unauthorized writes and invalid state transitions fail on the server/database, not just the UI.
- Test insert/update/delete policies as well as select policies; use Supabase DB/RLS tests where available and ensure tests cover allow and deny paths.

### Data and regression safety

- Seed/reset scripts clearly target a disposable local/development database and never silently reset production.
- Re-run migrations from a clean database and verify the migration history.
- Check for accidental network calls or privileged access in Client Components.
- Exercise authenticated server actions/routes with missing, expired, and unauthorized sessions.

## 14. GitHub, Vercel, and environment workflow

Use separate local/development, Preview, and Production environments. Preview should use development/test Supabase resources and synthetic data, not production supplier records. Production should use separate protected credentials/project settings.

- Prefer branch/PR-based changes and Vercel Preview deployments for verification.
- Never copy environment secret values into the repository or PR description. `.env.example` contains variable names and safe placeholders only.
- Use Vercel MCP to inspect project settings, build/deployment status, and logs when useful. Do not change production environment variables, domains, protection settings, or promote a deployment without explicit authorization.
- Vercel deployment is not the same as database migration. Ensure the target database has the committed migrations applied safely before treating a deployment as functional.
- Use GitHub MCP to inspect repository state or help with explicitly requested repository/PR actions. Review changed files and tests before any commit/push/PR/merge operation.
- Public repository contents must be safe for publication: synthetic fixtures only, no secrets, no exported private data, no internal-only documents, and no personal information that is irrelevant to the implementation.
- Add/update `.gitignore` for `.env*` (with explicit allow-list for `.env.example`), local Supabase state, build artifacts, logs, and generated caches.

## 15. Agent skills and current documentation

Skills are installed as separate `SKILL.md` packages, not pasted wholesale into this file. Keep this file concise enough to be reliably loaded every session; load detailed skills on demand. OpenCode searches project-level `.agents/skills/` in addition to its OpenCode-specific skill paths. Install project-level skills from the repository root and choose OpenCode/project scope in the installer if prompted. Review upstream licenses before committing copied skill files to a public repository.

Suggested skills (use Bun, never `npx`):

```sh
bunx skills add supabase/agent-skills --skill supabase
bunx skills add supabase/agent-skills --skill supabase-postgres-best-practices
bunx skills add vercel/next.js
bunx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
bunx skills add vercel-labs/agent-skills --skill deploy-to-vercel
```

Install only the skills that apply and check their current source/IDs if a command changes. The core Next.js guidance also comes from the version-matched docs bundled inside the installed `next` package.

Use these official sources as starting points; prefer MCP `search_docs` and installed skills when available:

- Next.js AI coding agents and bundled docs: https://nextjs.org/docs/app/guides/ai-agents
- Next.js App Router: https://nextjs.org/docs/app
- Next.js authentication guidance: https://nextjs.org/docs/app/guides/authentication
- Supabase + Next.js quickstart: https://supabase.com/docs/guides/getting-started/quickstarts/nextjs
- Supabase server-side auth: https://supabase.com/docs/guides/auth/server-side
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase MCP security and configuration: https://supabase.com/docs/guides/ai-tools/mcp
- Supabase AI tools and skills: https://supabase.com/docs/guides/ai-tools
- Vercel agent skills: https://vercel.com/docs/agent-resources/skills
- Vercel Git deployments/environments: https://vercel.com/docs/git and https://vercel.com/docs/deployments/environments
- Bun package manager and lockfile: https://bun.com/docs/pm/cli/install and https://bun.com/docs/pm/lockfile
- OpenCode instructions: https://opencode.ai/docs/instructions/
- OpenCode skills: https://opencode.ai/docs/skills/
- OpenCode agents: https://opencode.ai/docs/agents/

For Next.js changes, inspect the applicable file under `node_modules/next/dist/docs/` after `bun install`. For Supabase changes, use the Supabase skill and current official docs before choosing APIs or RLS patterns. Platform capabilities and skill locations can change; verify rather than assuming.

## 16. Task execution and reporting format

For any non-trivial task, use this sequence:

1. **Understand:** inspect current implementation, docs, git status, and relevant skill/documentation.
2. **Plan:** summarize the intended change, security/database impact, files likely to change, and verification steps.
3. **Implement:** deliver a vertical slice; keep changes scoped; add migrations/tests where required.
4. **Verify:** run targeted tests, type-check, lint, build, and relevant database/RLS tests as feasible.
5. **Review:** inspect diff, secrets, migrations, authorization paths, and side effects.
6. **Report:** state changed behavior, files/migrations, commands and actual results, manual steps still needed, and remaining risks.

When blocked by missing credentials, external service access, unavailable MCP tools, or an unconfigured database, continue with the safe work that can be done locally. Report the exact blocker and leave clear setup instructions; do not fabricate a successful integration test or remote change.

**Priority order:** safety and data integrity → correct authorization/RLS → end-to-end domain workflow → tests/observability → usability/accessibility → visual polish → future extensions.
