# ADR-001: Illustrative risk scoring model

- **Status:** Proposed — illustrative, pending faculty/practitioner validation.
- **Calculation version:** `illustrative-v1`.
- **Scope:** inherent risk, control effectiveness, residual risk, and evidence confidence. Resilience readiness is a separate record and is not part of any score.

## Context

The project documents specify 1–5 factor ratings and a set of weights, but do not establish an approved production formula or validated thresholds. This ADR records a reproducible, explainable, provisional model so scores can be demonstrated and tested without presenting them as an authoritative standard.

## Decision

### 1. Inherent-risk factors and weights

| Factor | Weight |
| --- | ---: |
| Service criticality | 30% |
| Data sensitivity | 25% |
| System access / integration | 20% |
| Dependency / concentration | 15% |
| Geographic exposure | 10% |
| **Total** | **100%** |

Weights are configurable but must total exactly 100% in every version.

### 2. Normalization and aggregation

Each factor is rated on a documented 1–5 scale and normalized as:

```
normalized = (rating - 1) / 4 * 100
```

So `1 -> 0`, `3 -> 50`, `5 -> 100`.

```
inherent = sum(weight_i * normalized_i)   // weights as fractions summing to 1
```

Compute at full precision; display rounded to the nearest integer. The stored breakdown must reproduce the displayed score.

### 3. Missing or invalid inherent factors are null, never zero

If any inherent factor is missing, unknown, or outside the inclusive range 1–5, the inherent score is `null` and the response includes an explicit list of the missing or invalid factors. Do not silently coerce an absent value to zero or to the lowest rating. A null score has no risk band and is displayed as "not calculable", with the reasons listed.

### 4. Risk bands

| Band | Inherent or residual score |
| --- | --- |
| Low | `0 <= score < 20` |
| Moderate | `20 <= score < 40` |
| Elevated | `40 <= score < 60` |
| High | `60 <= score < 80` |
| Critical | `80 <= score <= 100` |

Boundaries are inclusive at the lower end and exclusive at the upper end. Null scores are unbanded.

### 5. Control effectiveness and N/A

Control effectiveness is a separate 0–100 reviewer judgment, not derived from inherent risk. Responses marked N/A are **excluded from the control-effectiveness denominator**. If every applicable control is N/A, effectiveness is `null` (unknown), not 0 and not 100. The UI must say why the value is unknown.

### 6. Residual risk

```
residual = inherent * (1 - controlEffectiveness / 100)   // clamped to 0..100
```

If either input is `null`, residual is `null` with the reasons carried forward. Results are clamped so they can never be negative or above 100. Residual risk is a decision aid for a human, never an approval rule.

### 7. Evidence confidence (separate indicator)

Evidence confidence is the average of per-item points computed from evidence metadata (review status and freshness) in `illustrative-v1`:

- Status points: `verified` 100, `submitted` 70, `clarification` 40, `rejected` 10.
- An **expired** item (`valid_until` before the evaluation date) is capped at **20**.
- An item **not linked** to an assessment response is capped at **50**.
- With **no evidence metadata at all**, confidence is **0** with an explicit reason.
- The displayed label is high (>=80), moderate (>=50), low (>=20), or very low (<20).

Missing or expired evidence is an **assurance gap only**. It must not be treated as proof that a control is absent, must not silently reduce inherent risk, and must not automatically fail a control. Reviewer judgment is required where evidence is ambiguous. Caps are configurable and documented with the calculation version.

### 8. Versioning rule

Every stored score carries its calculation version (`illustrative-v1` initially) together with the factor ratings, normalized values, weights, and band. Any change to weights, normalization, bands, N/A handling, evidence caps, or the residual formula requires a **new version identifier**. Historical scores and breakdowns must not be reinterpreted or overwritten; earlier decisions keep the formula that produced them. Reassessment creates a new assessment version rather than mutating a decided one.

## Test obligations

Pure functions with Bun tests (`bun test`), including:

- Weights total exactly 100%.
- Ratings 1 and 5 map to 0 and 100; values 0, 6, non-numeric, and missing inputs are rejected or produce `null` with an explicit missing/invalid list.
- Missing inherent factor yields `null` and never zero.
- N/A responses are excluded from the control-effectiveness denominator; all-N/A yields `null`.
- Band edges: 0, 19.99/20, 39.99/40, 59.99/60, 79.99/80, 100.
- Control effectiveness 0 and 100 produce clamped residual values; no result is below 0 or above 100.
- Null inherent or control effectiveness propagates to a null residual with reasons.
- Evidence caps for unlinked and expired/stale evidence, and no conversion of an assurance gap into a control failure.
- Breakdowns are reproducible and explain the displayed score and band.

## Status and constraints

**Illustrative, pending faculty/practitioner validation.** The weights, scale, bands, and caps are provisional and require review before any real-world use. Inherent risk, control effectiveness, residual risk, evidence confidence, and resilience readiness are displayed separately and must not be collapsed into one opaque number. A score must never auto-approve a supplier or claim legal or regulatory compliance.
