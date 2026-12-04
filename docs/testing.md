# VRAP testing and local setup

All commands use Bun exclusively; do not use any alternative package manager or command runner.

## 1. Dependencies and static checks

```sh
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun test
bun run build
```

`bun test` covers pure scoring (weights, boundaries, N/A, missing values, residual clamping), evidence confidence, resilience rules, authorization matrix, input validation and assessment state transitions.

## 2. Local Supabase (disposable development only)

```sh
bunx supabase start
```

The local stack uses `127.0.0.1:54321` (API) and `127.0.0.1:54322` (Postgres). Its keys are local development keys and must not be committed.

Create a gitignored `.env.local` containing only:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local publishable key>
```

To verify migrations from an empty database:

```sh
bunx supabase db reset
```

This recreates the local database only. It applies, in order:

1. `20261204000001_initial_schema.sql`
2. `20261204000002_rls_policies.sql`
3. `20261204000003_business_service_owner.sql`
4. `20261204000004_vendor_assessment_submission.sql`
5. `20261204000005_approver_followup_insert.sql`

and then loads `supabase/seed.sql` (fictional data only).

RLS security tests:

```sh
bunx supabase test db
```

## 3. Demo accounts (development only)

The seed expects four real Supabase Auth users with fixed IDs. Create them through Supabase Studio (Authentication → Users) or the local Auth admin API using development-only synthetic emails. Do not commit passwords or keys. Their `user_profile` rows and vendor assignment are then inserted by re-running `supabase/seed.sql`; the seed is guarded by `auth.users` existence and does not delete anything.

If you use the E2E walkthrough, place the four locally generated passwords in `.env.local` under `VRAP_DEMO_ADMIN_PASSWORD`, `VRAP_DEMO_REVIEWER_PASSWORD`, `VRAP_DEMO_APPROVER_PASSWORD` and `VRAP_DEMO_VENDOR_PASSWORD`. That file is gitignored.

## 4. Browser walkthrough

```sh
bun run dev
bun run test:e2e
```

`test:e2e` first runs `tests/e2e/reset-fixture.ts`, which resets **only** the local demo assessment `50000000-...0002` and the synthetic `E2E Fixture Vendor`. It must never be pointed at a shared database. The walkthrough then verifies:

1. Admin sign-in and live dashboard triage panels.
2. Vendor intake with optional initial assessment, search and persisted detail.
3. Nimbus record with separate inherent risk, evidence confidence and resilience views.
4. Vendor representative answers and submits the assessment, and is denied other vendors and portfolio reports.
5. Reviewer recommendation with approver-only controls absent.
6. Approver decision, reassessment horizon and exactly one conditional follow-up.
7. Reports, CSV export and audit trail.
8. Event-triggered reassessment preserving the previous version.
9. Unauthenticated protected route redirect.

## 5. Evidence and status

Test evidence and the current status of every acceptance item are recorded in `docs/functional-completion-matrix.md`. Status labels follow the root `AGENTS.md`: only rows with a recorded command/browser result are `Verified — passing`.

No remote Supabase project, GitHub repository or Vercel deployment was modified during these checks. Local browser tests ran against `http://127.0.0.1:3000` and the local Supabase stack.
