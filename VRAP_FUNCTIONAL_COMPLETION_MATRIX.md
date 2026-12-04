# VRAP Functional Completion Matrix

**Purpose:** evidence-driven acceptance checklist for completing the existing VRAP application. Copy this file to `docs/functional-completion-matrix.md` in the repository and update it during implementation.

**Important:** This is an acceptance checklist derived from the supplied VRAP documentation. It is not a claim about the current source code or test results. The Feature Catalogue/SOP states that features present in source are not necessarily independently tested. Inspect the actual repository and mark the status only after verification.

## Status labels

- `Not inspected`
- `Missing`
- `Partially implemented`
- `Implemented — unverified`
- `Verified — passing`
- `Blocked`
- `Out of scope`

Every `Verified — passing` row must include a test name/command/result or reproducible manual test evidence and the date/environment. Route rendering alone is not acceptance evidence.

## Acceptance matrix

| ID | Module / feature | End-to-end expected behavior | Required negative / security test | Evidence to record | Initial status |
|---|---|---|---|---|---|
| AUTH-01 | Sign in | Real Supabase Auth session established; authorized user reaches correct workspace | Invalid credentials, no session, expired session, unavailable profile | Auth test + browser route | Not inspected |
| AUTH-02 | Sign out/session | Sign out invalidates application access and protected routes redirect appropriately | Directly navigate to protected route after sign out | Browser test | Not inspected |
| AUTH-03 | Trusted roles | Administrator, Reviewer, Approver, Vendor Representative assigned from trusted records | User cannot submit a different role or elevate own role | DB/RLS + server-action tests | Not inspected |
| AUTH-04 | Vendor assignment | Vendor Representative sees only assigned vendor/assessment and allowed follow-up records | Modify URL/ID to access another vendor | RLS and E2E denial | Not inspected |
| DASH-01 | Portfolio counts | Counts reconcile with authorized vendor/assessment records | Empty data, role-scope boundaries, DB failure | Query/integration + UI tests | Not inspected |
| DASH-02 | Risk-tier view | Tier breakdown matches central score output and thresholds | Boundary scores, missing factor, invalid value | Scoring + dashboard tests | Not inspected |
| DASH-03 | Evidence freshness/attention | Submitted, verified, stale, expired, rejected and clarification-needed evidence represented correctly | Date boundaries, missing valid-until, timezone boundary | Unit + integration tests | Not inspected |
| DASH-04 | Resilience watch | Dashboard identifies vendors with resilience gaps using separate readiness logic | Missing plan, untested or failed exercise | Resilience + UI test | Not inspected |
| DASH-05 | Priority/reassessment/overdue queues | Queue links to correct record and correctly flags due/overdue items | Due-date edge, completed action, inaccessible records | Query + browser test | Not inspected |
| DASH-06 | Recent audit activity | Shows real activity only for authorized data | Vendor user cannot infer unrelated portfolio activity | Integration + role test | Not inspected |
| VEND-01 | Vendor register/search | List and search by vendor name/category returns correct records | Empty search, special characters, unauthorized vendor | Query/UI test | Not inspected |
| VEND-02 | Filters | Filter by inherent-risk tier and lifecycle status | Combined filters, reset, stale filter state | UI + query test | Not inspected |
| VEND-03 | Vendor intake | Create vendor with owner/contact, category/location, exposure inputs, flags and notes | Invalid fields, duplicate, unauthorized create, failed DB write | Integration + negative tests | Not inspected |
| VEND-04 | Vendor update/details | Edited vendor persists after reload and related screens stay consistent | Wrong vendor ID, invalid update, stale write if relevant | Integration + E2E | Not inspected |
| VEND-05 | Start assessment from intake | Optional flag creates initial assessment linked to correct vendor and template | Duplicate submit must not create duplicate assessment | Transaction/idempotency test | Not inspected |
| SERV-01 | Service catalogue read | Business service and criticality appear accurately in dependency views | Unauthorized reads, empty catalogue | Query + UI test | Not inspected |
| SERV-02 | Add dependency | Vendor linked to an existing service with primary/partial/backup type and concentration where known | Wrong service ID, invalid concentration, duplicate mapping | Integration + validation tests | Not inspected |
| SERV-03 | Remove dependency | Mapping removed and both vendor/service views update consistently | Unauthorized removal, repeated removal | Integration + browser test | Not inspected |
| SERV-04 | Dependency-derived factor | Dependency/concentration inputs follow documented logic derived from service mapping | No mappings, multiple services, inconsistent concentration | Unit + integration tests | Not inspected |
| ASMT-01 | Initial assessment | Assessment is created with correct vendor, template/version, due date and lifecycle state | Invalid vendor/template, unauthorized creation | DB + browser test | Not inspected |
| ASMT-02 | Questionnaire render | Questions render in correct order/domain and with required flags/weights where applicable | Missing template/questions; invalid question ID | UI + data test | Not inspected |
| ASMT-03 | Save responses | Yes/partial/no/N/A responses and comments persist and reload accurately | Invalid enum, wrong assessment/version, unauthorized vendor | Integration + RLS tests | Not inspected |
| ASMT-04 | Required completeness | Submit validates all required answers and allowed N/A rules | Incomplete submission is rejected with useful field errors | Unit + browser tests | Not inspected |
| ASMT-05 | Submit for review | Valid complete assessment transitions to review and records the actor/time | Duplicate submit, submit after final decision, wrong role | State-transition test | Not inspected |
| ASMT-06 | Follow-up assessment/version | Event/reassessment creates next version with reason and preserves old versions/decisions | Previous submitted version must not be overwritten | DB constraint/integration test | Not inspected |
| EVID-01 | Evidence metadata | Title/type/filename reference/owner/valid-until/status persist and display | Missing required metadata, invalid date, wrong vendor/answer ID | Integration test | Not inspected |
| EVID-02 | Link evidence to answer | Reviewer/vendor can link only authorized, compatible evidence to correct answer | Cross-vendor or cross-assessment evidence linking | RLS/integration test | Not inspected |
| EVID-03 | Review status | Submitted/verified/rejected/clarification-requested status follows permitted transitions | Unauthorized status edit, invalid transitions | Unit + server-action tests | Not inspected |
| EVID-04 | Reviewer note editing | Existing reviewer notes can be updated by permitted roles and persist with history | Vendor user cannot edit internal reviewer note | Browser + authorization test | Not inspected |
| EVID-05 | Stale/expired | Status reflects valid-until date and freshness rules in lists, vendor details and dashboard | Date/time boundaries and inconsistent status views | Unit + integration tests | Not inspected |
| SCORE-01 | Inherent model inputs | Five inputs validate correctly on documented 1–5 scale | 0, 6, strings, missing required input | Unit tests | Not inspected |
| SCORE-02 | Weights/breakdown | Service criticality 30%, data sensitivity 25%, system access/integration 20%, dependency/concentration 15%, geography 10%; total 100% | Weight total drift; wrong factor weights | Unit tests | Not inspected |
| SCORE-03 | Normalization/bands | Central formula and thresholds are documented, reproducible and consistently used | Exact threshold boundaries, missing values, invalid values | Unit + component tests | Not inspected |
| SCORE-04 | Control effectiveness/residual risk | Control view and residual-risk view follow one documented centralized model | Impossible/out-of-range score; missing answer; N/A handling | Unit tests + explanation assertion | Not inspected |
| SCORE-05 | Evidence confidence | Completeness/freshness affects confidence without automatically treating missing evidence as control failure | Expired evidence falsely alters control truth | Unit + integration tests | Not inspected |
| SCORE-06 | Score explanation | UI explanation matches actual formula inputs and saved score/version | Displayed factors disagree with computed result | UI/integration test | Not inspected |
| RES-01 | Resilience record | Continuity-plan status, exercise date/outcome, RTO and notes persist | Invalid RTO/date, unauthorized update | Integration tests | Not inspected |
| RES-02 | Readiness status | Separate readiness view reflects documented provisional logic | Missing plan, no/old/failed exercise, recent successful exercise | Unit + UI tests | Not inspected |
| FIND-01 | Findings | Authorized reviewer/admin creates severity-rated finding with impact/status and correct links | Wrong-vendor link, wrong role, missing required fields | Integration + RLS tests | Not inspected |
| ACT-01 | Actions | Create action with title, owner, due date and permitted state transitions | Unauthorized owner assignment, invalid transition | Integration tests | Not inspected |
| ACT-02 | Overdue/status | Overdue work and open/in-progress/done statuses agree across register, detail and dashboard | Completed action still shown overdue; date boundary | Unit + UI tests | Not inspected |
| ACT-03 | Vendor-owned follow-up | Vendor Representative may perform only permitted updates to assigned own items | Cannot reassign, close restricted action or edit other vendor item | RLS + E2E tests | Not inspected |
| EXC-01 | Exception proposal | Store title/rationale/compensating controls/proposer/expiry with correct vendor relation | Missing rationale, compensating controls or expiry | Validation + integration | Not inspected |
| EXC-02 | Exception decision | Approver/admin can activate/retire according to rules and history is preserved | Reviewer/vendor attempts decision; expired exception activation rules | Authorization + state tests | Not inspected |
| EXC-03 | Exception expiry | Expiry state updates consistently in register/profile/report | Boundary date; expired exception falsely shown active | Unit + integration tests | Not inspected |
| REV-01 | Reviewer rationale | Reviewer records rationale and recommendation and submits to approver | Vendor or unauthorized user attempts submission | Integration/RLS tests | Not inspected |
| REV-02 | Approver decisions | Approver records approved/conditional/on-hold/rejected, rationale, conditions and horizon/date | Reviewer/vendor decision attempt; missing mandatory rationale/conditions | State + authorization tests | Not inspected |
| REV-03 | Conditional follow-up | Conditional approval creates exactly one correctly linked follow-up action with owner/due date | Duplicate decision/retry must not create duplicates | Transaction/idempotency test | Not inspected |
| REAS-01 | Event-triggered reassessment | Reason such as incident, material change or evidence expiry creates new assessment version | Empty reason, unauthorized trigger, duplicate version | Integration test | Not inspected |
| REAS-02 | Next date | Reassessment horizon is calculated/recorded consistently and displayed correctly | Timezone/day boundary; incorrect horizon | Unit + integration tests | Not inspected |
| AUD-01 | Vendor activity | Material vendor changes record accurate actor/action/time | Client cannot forge or edit event | DB/RLS tests | Not inspected |
| AUD-02 | Assessment activity | Submissions/reviews/decisions/changes create traceable events | Unauthorized direct event insertion/edit/deletion | Integration + RLS tests | Not inspected |
| REP-01 | Portfolio report | Authorized roles see correct current state, risks, evidence, resilience and dates | Vendor Representative must be denied | Query/integration + browser tests | Not inspected |
| REP-02 | Vendor summary/print | Printable summary reflects a real authorized vendor assessment | Wrong vendor ID, missing data, stale cached data | E2E test | Not inspected |
| STAT-01 | Project status | Status labels distinguish implemented from tested/planned/blocked | Must not mark based solely on route or seed presence | Manual review + data consistency | Not inspected |
| DB-01 | Migrations | Fresh isolated Supabase schema builds from committed migrations | Migration fails/depends on untracked dashboard edits | Fresh DB migration run | Not inspected |
| DB-02 | Seed data | Fictional demo data reproducibly establishes Nimbus scenario and relations | Seed command never resets shared/production data silently | Seed/setup test | Not inspected |
| SEC-01 | RLS coverage | All user-exposed tables have justified grants and RLS policies | anon and wrong-role select/insert/update/delete denied | RLS policy tests | Not inspected |
| SEC-02 | Secrets | No service/secret key in browser bundle, public env variable, logs or Git | Scan repository/build artifacts for secret patterns | Automated scan + manual review | Not inspected |
| E2E-01 | Full SOP journey | Admin → Nimbus/version 2 → Reviewer → Approver → Vendor Rep isolation → Reports/Audit/Status | Cross-role ID tampering and forbidden actions rejected | Playwright/E2E report + manual recording | Not inspected |
| QUAL-01 | Type/lint/test/build | Typecheck, lint, tests and production build pass using Bun scripts | Regression check after changes | Command output captured in report | Not inspected |

## Explicit scope boundaries

- Evidence is metadata only for the current documented MVP. The filename/reference must not be represented as an upload or secure document store.
- Dedicated privacy-assurance and AI-governance modules, automated legal/compliance decisions, AI-based approval, live threat feeds, procurement/identity/ticketing integrations, full incident response, and production-grade multi-tenancy are outside the documented MVP.
- Participant recruitment and user evaluation are planned research activities conditional on faculty/institutional approval, access, and voluntary participation. Do not fake findings or collect participant data as part of code completion.
- Human reviewer and approver decisions are mandatory; scores do not approve suppliers or establish compliance.

## Required workflow-level test scenario

Use only fictional data:

1. Admin signs in and opens Dashboard.
2. Admin opens `Nimbus Cloud Hosting`, checks risk factors, service dependencies and evidence freshness.
3. Open Nimbus assessment version 2 and trace responses, linked evidence, score factors and separate resilience readiness.
4. Reviewer reviews evidence, updates notes/rationale and sends the recommendation for decision.
5. Approver records a decision and reassessment horizon; conditional approval creates the intended follow-up action once.
6. Vendor Representative can access only the assigned Nimbus assessment and permitted own follow-up actions; cross-vendor IDs are denied.
7. Authorized internal user checks portfolio/vendor reporting, audit history and project status.
8. Trigger reassessment with a reason; verify a new version is created and prior evidence/decisions remain available.

## Evidence recording template

For each row that changes status, record:

- **Date/environment:** local / isolated Supabase development / Vercel Preview.
- **Changed files/migration:** exact paths.
- **Test evidence:** exact command or browser steps, test name and observed result.
- **Security evidence:** relevant role/RLS allow and deny tests.
- **Known limitation/blocker:** exact unresolved issue and next step.
