# VRAP — Vendor Risk Assessment Portal

**Deployed production app:** https://vrap-jainam1673s-projects.vercel.app
**Supabase project ref:** `mnnnwtrobkwnigtigzmg` (dedicated VRAP project, synthetic data only).


VRAP is a local, academic prototype for third-party cybersecurity risk assessment and operational resilience. It links vendor profiles, business-service dependencies, questionnaire responses, evidence metadata, explainable risk calculations, resilience records, findings, exceptions, human decisions, and reassessment in one auditable workflow.

**Status: greenfield local implementation.** The earlier project documents describe a prototype whose source was not present in this workspace, so this repository is being built from scratch. This documentation describes the intended design and setup; it does not claim that workflows, migrations, tests, or deployment have been verified.

- Academic MVP, not a production-certified GRC platform.
- All vendor, service, assessment, and evidence records are fictional/synthetic. No real supplier data is used.
- One organizational workspace; no multi-tenancy.

## Stack

- Next.js 16 (App Router) and React 19
- Strict TypeScript
- Bun as the only package manager and script runner
- Supabase Auth, Supabase-hosted PostgreSQL, Row Level Security (RLS), and `@supabase/ssr` cookie-aware clients
- Zod for input validation at system boundaries

## Quick start

```sh
bun install --frozen-lockfile
bun run dev
```

Open <http://localhost:3000/login>. A login requires a configured Supabase project and demo users; see Setup below.

## Scripts

Declared in `package.json` and invoked through Bun:

| Command | Script | Purpose |
| --- | --- | --- |
| `bun run dev` | `next dev` | Local development server |
| `bun run build` | `next build` | Production build |
| `bun run start` | `next start` | Serve a production build |
| `bun run typecheck` | `tsc --noEmit` | Strict TypeScript check |
| `bun run lint` | `eslint .` | Linting |
| `bun test` | `bun test` | Bun test runner (domain/unit tests) |

## Setup

1. Create a **dedicated development** Supabase project, separate from any production resource. Copy `.env.example` to an ignored `.env.local` and fill in the project URL and publishable key. Never commit `.env.local`.
2. Apply committed migrations **locally first** with the Supabase CLI: `bunx supabase start`, then `bunx supabase db reset`. Reset replays `supabase/migrations/` against a clean local database and loads `supabase/seed.sql`.
3. Only after local verification, apply the same migrations to the development project (for example `bunx supabase db push`). Do not point this at a production database. A deployment is not a migration.
4. Create four fictional demo users in Supabase Auth for the local/development project: **Administrator**, **Reviewer**, **Approver**, and **Vendor Representative**. Use synthetic credentials stored only in a local password manager or ignored local file, never in this repository. The old persona picker is a demo convenience and must not be the sole access control: roles and vendor assignments are database-backed and checked server-side and by RLS.
5. Load fictional `supabase/seed.sql` **only** into a disposable local/development database. Reseeding is destructive; never run it against production.

Paths such as `supabase/migrations/` and `supabase/seed.sql` are the intended locations. Verify they exist before running these commands: when this documentation was written, migrations and seed data were still being created by other agents and were not yet present.

## Security and limitations

Read this before changing anything:

- **Authentication:** Supabase Auth replaces the demo persona picker. Sessions are verified server-side. Roles and vendor assignments come from trusted database-backed data, never from browser-supplied values.
- **Authorization:** RLS is mandatory and is the authorization boundary on every application table. The publishable key is public but is not authorization. No secret or service-role key is used in normal user paths.
- **Evidence is metadata only:** title/type, filename reference, owner, validity date, link to an answer, review status, and freshness. There is **no upload, no private storage bucket, and no malware scanning**. A filename is a reference, not a stored or scanned file. Missing or stale evidence is an assurance gap, not proof a control is absent.
- **Scores are provisional decision aids**, not certifications and not claims of legal or regulatory compliance. See [docs/risk-scoring.md](docs/risk-scoring.md).
- **No automated approval.** All approvals, rejections, conditions, and exceptions are explicit human decisions with recorded rationale and history.
- **Out of scope for the MVP:** multi-tenancy, external procurement or identity integrations, live threat-intelligence feeds, automated compliance decisions, and dedicated AI-governance/privacy modules.
- **No production deployment was performed.** No remote Supabase project, GitHub repository, or deployment was created or modified by this documentation work.

## Testing

```sh
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun test                  # pure domain units: scoring, lifecycle, validation
bun run build
bunx supabase db reset    # local disposable DB: migrations + fictional seed
bunx supabase test db     # pgTAP RLS/policy tests
bun run dev               # required for the browser walkthrough
bun run test:e2e          # resets only the local demo fixture, then runs Playwright
```

See [docs/testing.md](docs/testing.md) for local Supabase setup and demo-account instructions.

CI should install with `bun install --frozen-lockfile` and run checks through Bun. Tests must prove behavior (allow and deny paths, invalid and unauthorized requests), not merely that routes render.

### Verification status in this workspace

The following were executed locally with Bun 1.4.4 and passed:

- `bun install --frozen-lockfile`
- `bun run typecheck` (no errors)
- `bun run lint` (no errors)
- `bun test` — 40 passing tests across scoring, evidence confidence, resilience, authorization, validation and workflow transitions
- `bun run build` — Next.js 16.4.5 production build completed
- `bunx supabase start` and `bunx supabase db reset` — all five migrations and the fictional seed applied successfully to a fresh disposable local database
- `bunx supabase test db` — 38 pgTAP RLS tests passed
- `bun run test:e2e` — 10 browser checks passed against the running app and local Supabase

Not verified: remote Supabase project behavior, Vercel preview/production deployment, practitioner/user evaluation, file uploads (out of scope), and production hardening. No remote Supabase project, GitHub repository or Vercel deployment was created or modified.

## Documentation

- [Risk scoring ADR](docs/risk-scoring.md) — illustrative weights, bands, evidence caps, and versioning.
- [Target architecture](docs/architecture.md) — request path, module map, lifecycle state machine, audit policy, and test strategy.
