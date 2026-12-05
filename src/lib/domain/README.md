# VRAP domain layer

Pure, side-effect-free TypeScript used by server actions, data-access code and
UI presenters. No network calls, no database clients, no secrets.

| Module | Responsibility |
| --- | --- |
| `scoring.ts` | Explainable inherent risk, control effectiveness, residual risk, evidence confidence, resilience readiness |
| `validation.ts` | Zod v4 schemas for mutation inputs (UUIDs, strict field sets) |
| `authz.ts` | Role/permission matrix and forbidden-check helper |

**Scores are decision aids only.** They never approve, reject, certify or
auto-select a supplier, and they never imply legal or regulatory compliance.
Every approval, rejection, exception and risk acceptance remains a recorded
human decision.

## Inherent risk — illustrative formula (`illustrative-v1`)

Each factor is a 1–5 integer rating. It is normalized to 0–100 with
`(rating - 1) / 4 * 100`, multiplied by its weight, and summed:

| Factor | Weight |
| --- | ---: |
| Service criticality | 30% |
| Data sensitivity | 25% |
| System access / integration | 20% |
| Dependency / concentration | 15% |
| Geographic exposure | 10% |
| **Total** | **100%** |

The total is rounded to one decimal. Each breakdown entry carries the original
rating, the weight and the exact contribution points, so the displayed score
can be re-derived from the breakdown. Contributions are exact multiples of
0.25; only the final total is rounded.

`calculationVersion` is returned with every result. Persist it alongside a
score so later readers know which formula produced it. Changing weights or
thresholds requires a new version; do not reinterpret earlier scores.

These weights and bands are **provisional and pending faculty/practitioner
validation**. They are documented in `AGENTS.md` §10 as illustrative, not an
approved production standard.

### Bands

Bands are half-open intervals on the 0–100 scale:

| Band | Range |
| --- | --- |
| `low` | 0 ≤ score < 40 |
| `medium` | 40 ≤ score < 60 |
| `high` | 60 ≤ score < 80 |
| `critical` | 80 ≤ score ≤ 100 |

`bandForScore` clamps out-of-range inputs to 0–100 and rejects non-finite
values with a `RangeError`. Exactly 100 falls in `critical`.

### Missing and invalid value policy

A factor is valid only when it is an integer from 1 to 5. A missing or invalid
factor is listed in `missing` with a reason; it is **not** silently treated as
zero. If any factor is missing or invalid, `score` and `band` are both `null`,
but all valid factors still appear in `breakdown` so a partial assessment is
auditable. This is an assurance gap, not evidence that a risk factor is absent.

## Control effectiveness

`calculateControlEffectiveness` accepts weighted answers:

- `yes` = 100, `partial` = 50, `no` = 0, `na` = excluded.
- N/A answers are removed from **both** numerator and denominator; weights are
  never coerced to zero or to a default value.
- The result is a weighted percentage (rounded to one decimal) over
  `appliedWeight`. `excluded` reports the total weight removed (N/A,
  unrecognized answers or non-positive/non-finite weights).
- With no usable answers the score is `null` and `detail` says so; this is not
  evidence that controls failed.

## Residual risk

`calculateResidualRisk(inherentScore, controlScore)` is a decision aid:
`residual = inherent * (1 - control / 100)`, clamped to 0–100 and rounded to
one decimal. `controlScore` is the control-effectiveness percentage from above.
Either input being `null` (or non-finite) returns `score: null`, `band: null`
and an explanatory `detail` — no default inputs are assumed. The same band
thresholds are reused; residual risk is still not a decision.

## Evidence confidence

Evidence records here are **metadata only** (title, type, filename reference,
owner, validity date, response link, review status, rationale). A filename is
not an upload and does not mean a file was stored or malware-scanned.

Per-item points: `verified` = 100, `submitted` = 70, `clarification` = 40,
`rejected` = 10. The result is the rounded mean across items. `asOf` is the ISO
timestamp at evaluation time; a `validUntil` earlier than that caps the item
at 20 points, and an unlinked item caps at 50 points. Each cap adds a reason.
No items means score 0, label `none`, and a reason explicitly stating
**"assurance gap only"**. Freshness/completeness confidence is kept separate
from control truth: missing or stale evidence never proves a control failed.

Evidence confidence labels (not risk bands): `high` ≥ 80, `medium` ≥ 50, `low` ≥ 20, otherwise `very low`, plus
`none` for an empty set.

## Resilience readiness

`assessResilience` applies deterministic rules and returns `status` plus
`reasons`:

1. No continuity plan (`none`) → `not_ready`.
2. Unrecognized plan status, an outcome without a valid date, or an invalid
   RTO → `unknown`.
3. Draft plan, no recorded exercise, an exercise older than 12 months, a
   non-passing exercise, or a missing RTO → `needs_attention`.
4. Finalized plan, passing exercise within 12 months, RTO present → `ready`.
   Known gaps are listed as reasons.

Readiness is an indication from records only. It never claims recovery is
guaranteed and is displayed separately from the cyber-risk score.

## Authorization

`authz.ts` encodes the intended responsibility split:

- **Administrator:** all permissions.
- **Reviewer:** intake, vendor updates, assessment issue, evidence review,
  resilience updates, findings, recommendations, exception proposal, reports,
  audit — **not** `decision.record` and **not** `exception.decide`.
- **Approver:** `decision.record`, `exception.decide`, reports, audit —
  **not** `response.update`.
- **Vendor representative:** `response.update` only. Ownership/assignment of
  the specific response is checked in the data layer; no reports, audit,
  decisions or exception decisions.

`assertCan` throws `Error('FORBIDDEN')`. Callers must obtain the role from a
verified server-side session; a browser-supplied role is untrusted.

## Validation

All schemas are Zod v4 and `.strict()`, so unknown fields are rejected. All
identifiers are UUIDs. `evidenceSchema` accepts metadata only. `decisionSchema`
requires a rationale and records a human `outcome`; no score can produce it.
