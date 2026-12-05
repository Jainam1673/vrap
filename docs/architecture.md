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

## Data-access architecture

The application uses one data-access pattern: Supabase JS through cookie-aware `@supabase/ssr` clients. Normal user reads and writes run with the authenticated user's context, so RLS is the authorization boundary. Drizzle is not used; the documented prototype's ORM approach was not retained because privileged connections would bypass the caller's JWT and RLS context.

1. **SQL migrations** under `supabase/migrations/` are the source of truth: tables, keys, constraints, indexes and RLS policies, applied locally first.
2. **Server Components** load read-only data through `src/lib/data/queries.ts` using `createClient()` from `src/lib/supabase/server.ts`.
3. **Server Actions** call `requireSession(permission)` before every mutation, validate input with Zod, and write audit events through trusted paths only.
4. **Role and vendor assignment** come from `user_profile` and `user_vendor_assignment`, never from browser input.

## Test strategy

- `bun test`: pure domain logic — scoring boundaries, N/A handling, evidence caps, lifecycle transitions and forbidden transitions.
- `bunx supabase test db`: pgTAP RLS tests — `anon` denied; authenticated roles and vendor representatives allowed/denied per policy; selector, insert, update, and delete paths; cross-vendor ID tampering denied.
- Server Action tests: missing, expired, and unauthorized sessions; invalid input; invalid state transitions; no fabricated success responses.
- Build gates: `bun run typecheck`, `bun run lint`, `bun run build` after `bun install --frozen-lockfile`.
- Reports and dashboard queries must reflect authorized data only and identify synthetic/demo data.

## Known gaps

- Evidence remains metadata only: no private upload/storage, no malware scanning and no stored files.
- Scoring bands and weights are illustrative and pending faculty/practitioner validation.
- Remote deployment smoke testing covers sign-in, dashboard and vendor register; the full E2E suite runs locally.
- No practitioner/user evaluation has been performed.

