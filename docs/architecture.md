# VRAP target architecture

**Status:** target design for a greenfield local implementation. The paths and modules below are the intended layout, not a claim that they already exist. Verify against the repository and the installed Next.js docs (`node_modules/next/dist/docs/`) before changing behavior.

## Principles

- Server Components render reads; Server Actions handle mutations; `'use client'` is limited to necessary browser interaction and local state.
- Every ordinary request runs with the signed-in user's Supabase context. RLS is the authorization boundary, not the UI.
- No secret or service-role key is used in user paths; the publishable key is public and is not authorization.

```mermaid
flowchart TD
    Browser[Browser / Client Component] --> Proxy[proxy.ts: session cookie refresh + coarse /login redirect only]
    Proxy --> SC[Server Component: read via user-scoped Supabase client]
    Proxy --> SA[Server Action: validate input with Zod]
    SA --> Auth[lib/auth: getUser + assertCan]
    Auth --> Data[lib/data: user-scoped queries]
    SC --> Data
    Data --> SSR[@supabase/ssr cookie-aware client]
    SSR --> DB[(Supabase Postgres + RLS)]
    Mig[supabase/migrations: versioned SQL] --> DB
    Tests[bun test + supabase test db] --> DB
```

## Request path

1. `proxy.ts` refreshes the Supabase session cookie and performs only a coarse unauthenticated redirect to `/login`. It makes **no** fine-grained authorization decision. Confirm the current request-interception convention for the installed Next.js 16 version before editing it.
2. Read-only pages are Server Components that call user-scoped data functions. The Supabase client inherits the request cookies, so RLS evaluates policies for the signed-in user.
3. Mutations are Server Actions that validate untrusted input with Zod, call `getUser()` to verify the session server-side, and call `assertCan(...)` to check role, vendor assignment, record ownership, and allowed state transition before writing.
4. Data access is centralized per entity in `lib/data/`. Domain rules (scoring, lifecycle) are pure modules in `lib/domain/`, independent of Supabase and UI.

## Module map (intended)

| Area | Responsibility |
| --- | --- |
| `app/` | App Router pages, layouts, Server Actions, loading/error/permission states |
| `proxy.ts` | Session refresh and coarse route redirect only |
| `lib/supabase/` | Cookie-aware server/browser client factories using `@supabase/ssr` |
| `lib/auth/` | `getUser`, role lookup, `assertCan` authorization helpers |
| `lib/domain/` | Pure scoring, evidence confidence, and assessment lifecycle logic |
| `lib/data/` | User-scoped queries and mutations per entity |
| `supabase/migrations/` | Timestamped SQL migrations (schema, constraints, indexes, RLS policies) |
| `supabase/seed.sql` | Deterministic fictional seed data for disposable databases |
| `supabase/tests/` | pgTAP tests for RLS allow/deny paths |
| `tests/` | Bun unit tests for pure domain logic |

## Assessment lifecycle state machine

Core states: `draft -> vendor_complete -> in_review -> decision`.

| From | To | Who | Condition |
| --- | --- | --- | --- |
| `draft` | `vendor_complete` | Vendor Representative | All assigned responses complete; server validates completeness |
| `vendor_complete` | `in_review` | Reviewer | Reviewer claims the assessment; responses become read-only to the vendor |
| `in_review` | `vendor_complete` | Reviewer | Returned for clarification with a recorded reason |
| `in_review` | `decision` | Approver | Explicit human decision with rationale (approved, conditional, on hold, rejected, or agreed equivalent) |

Rules:

- Out-of-order transitions (for example `draft -> decision`) are rejected server-side and by database constraints.
- A Vendor Representative cannot self-approve; a Reviewer cannot make the approver's decision; an Approver does not edit questionnaire responses unless policy explicitly grants it.
- A decision does not mutate the decided version. Reassessment or material change/incident creates a **new assessment version** with a recorded reason, preserving prior review and decision history.
- Reassessment dates, conditional actions, and time-limited exceptions are tracked after `decision`; exceptions require rationale, compensating controls, and expiry.

## Audit event policy

- Append-only records for sensitive transitions: actor (auth user id), action, entity type and id, UTC timestamp, and sufficient changed-field/rationale metadata for review.
- Written only by trusted server-side code on real transitions. Never invent or backfill entries for actions that did not occur.
- Normal clients cannot insert, update, or delete audit events; RLS exposes only the minimum read access needed. If a narrowly scoped server-only privileged write is ever required, it must be independently authorized, documented, and tested, and must never be used for ordinary CRUD.
- Do not copy unnecessary sensitive data into audit records.

## Data-access migration strategy

The documented prototype used Drizzle ORM. Because privileged PostgreSQL connections do not automatically carry the end user's Supabase JWT/RLS context, the target for user traffic is Supabase JS with user-scoped clients:

1. **Inventory** existing Drizzle queries and entities; map them to the agreed domain model without creating duplicate tables.
2. **SQL migrations** under `supabase/migrations/` become the source of truth: tables, keys, constraints, indexes, and RLS policies, applied locally before any remote use.
3. **User-scoped client** replaces each Drizzle query path with authorized Supabase JS calls, with allow and deny tests per operation.
4. **Remove Drizzle** only after equivalent behavior and migration/RLS coverage exist. If a specific server-only use case remains, document the reason and prove its authorization model.

## Test strategy

- `bun test`: pure domain logic — scoring boundaries, N/A handling, evidence caps, lifecycle transitions and forbidden transitions.
- `bunx supabase test db`: pgTAP RLS tests — `anon` denied; authenticated roles and vendor representatives allowed/denied per policy; selector, insert, update, and delete paths; cross-vendor ID tampering denied.
- Server Action tests: missing, expired, and unauthorized sessions; invalid input; invalid state transitions; no fabricated success responses.
- Build gates: `bun run typecheck`, `bun run lint`, `bun run build` after `bun install --frozen-lockfile`.
- Reports and dashboard queries must reflect authorized data only and identify synthetic/demo data.

## Known gaps

- Greenfield workspace: at documentation time only `AGENTS.md` and `package.json` were present; no app code, migrations, seed data, or tests had been verified.
- Scripts are declared but not confirmed to pass; no install, typecheck, lint, test, or build was executed for this documentation.
- No Supabase project is linked; no remote project, repository, or deployment was created or modified.
- Drizzle-to-Supabase-JS parity has not started; RLS policy coverage is a target, not a verified property.
- Evidence remains metadata only: no private upload/storage, no malware scanning, no stored files.
- Scoring is illustrative and pending validation; resilience readiness is designed as a separate record and is not yet a verified workflow.
