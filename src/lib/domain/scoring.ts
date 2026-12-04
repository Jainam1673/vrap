/**
 * VRAP pure domain scoring functions.
 *
 * IMPORTANT: every number produced here is an ILLUSTRATIVE DECISION AID. Scores
 * do not approve, reject, or certify a vendor, and they do not imply legal or
 * regulatory compliance. Human reviewers and approvers retain all decisions.
 *
 * The formula, thresholds and missing-value policy are documented in
 * ./README.md. `calculationVersion` is returned so that a stored score can be
 * interpreted against the formula that produced it.
 */

export type InherentFactors = {
  serviceCriticality: number;
  dataSensitivity: number;
  systemAccess: number;
  dependencyConcentration: number;
  geographicExposure: number;
};

export type FactorKey = keyof InherentFactors;

export type RiskBandKey = 'low' | 'moderate' | 'elevated' | 'high' | 'critical';

/** A band covers scores >= previous band's max and < this band's max. */
export interface RiskBand {
  key: RiskBandKey;
  max: number;
}

export interface RiskContribution {
  key: FactorKey;
  label: string;
  /** Original 1-5 rating, or the normalized value where noted. */
  rating: number;
  /** Percentage weight from RISK_WEIGHTS. */
  weight: number;
  /** Contribution points on the 0-100 score scale (weight applied). */
  contribution: number;
}

export interface InherentRiskResult {
  score: number | null;
  band: RiskBand | null;
  breakdown: RiskContribution[];
  /** Missing or invalid factors, each with an explanatory message. */
  missing: string[];
  calculationVersion: string;
}

export interface ControlAnswer {
  weight: number;
  answer: 'yes' | 'partial' | 'no' | 'na';
}

export interface ControlEffectivenessResult {
  score: number | null;
  /** Sum of weights that entered the weighted average. */
  appliedWeight: number;
  /** Sum of weights excluded (N/A, unrecognized, or invalid weights). */
  excluded: number;
  detail: string;
}

export interface ResidualRiskResult {
  score: number | null;
  band: RiskBand | null;
  detail: string;
}

export interface EvidenceItem {
  status: 'submitted' | 'verified' | 'rejected' | 'clarification';
  validUntil: string | null;
  linked: boolean;
}

export interface EvidenceConfidenceResult {
  score: number;
  label: string;
  reasons: string[];
  /** ISO timestamp at which freshness was evaluated. */
  asOf: string;
}

export interface ResilienceRecord {
  continuityPlanStatus: 'none' | 'draft' | 'approved';
  lastExerciseDate: string | null;
  lastExerciseOutcome: 'pass' | 'partial' | 'fail' | null;
  rtoHours: number | null;
  gaps?: string[];
}

export type ResilienceStatus = 'ready' | 'needs_attention' | 'not_ready' | 'unknown';

export interface ResilienceResult {
  status: ResilienceStatus;
  reasons: string[];
}

/** Illustrative weights: provisional, pending faculty/practitioner validation. */
export const RISK_WEIGHTS = {
  serviceCriticality: 30,
  dataSensitivity: 25,
  systemAccess: 20,
  dependencyConcentration: 15,
  geographicExposure: 10,
} as const satisfies Readonly<Record<FactorKey, number>>;

export const CALCULATION_VERSION = 'illustrative-v1' as const;

/**
 * Upper (exclusive) bounds. A factor score of 20 is 'moderate', not 'low'.
 * Bands: low <20, moderate <40, elevated <60, high <80, critical >=80.
 */
export const RISK_BANDS = [
  { key: 'low', max: 20 },
  { key: 'moderate', max: 40 },
  { key: 'elevated', max: 60 },
  { key: 'high', max: 80 },
  { key: 'critical', max: 100 },
] as const satisfies readonly RiskBand[];

export const RISK_BAND_LABELS: Readonly<Record<RiskBandKey, string>> = {
  low: 'Low inherent exposure',
  moderate: 'Moderate inherent exposure',
  elevated: 'Elevated inherent exposure',
  high: 'High inherent exposure',
  critical: 'Critical inherent exposure',
};

const FACTOR_LABELS: Readonly<Record<FactorKey, string>> = {
  serviceCriticality: 'Service criticality',
  dataSensitivity: 'Data sensitivity',
  systemAccess: 'System access / integration',
  dependencyConcentration: 'Dependency / concentration',
  geographicExposure: 'Geographic exposure',
};

const FACTOR_KEYS: readonly FactorKey[] = [
  'serviceCriticality',
  'dataSensitivity',
  'systemAccess',
  'dependencyConcentration',
  'geographicExposure',
];

const EVIDENCE_STATUS_POINTS: Readonly<Record<EvidenceItem['status'], number>> = {
  verified: 100,
  submitted: 70,
  clarification: 40,
  rejected: 10,
};

const TWELVE_MONTHS_MS = 365 * 24 * 60 * 60 * 1000;

function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

/** Convert a 1-5 rating to the 0-100 scale used by the weighted sum. */
function normalizeRating(rating: number): number {
  return ((rating - 1) / 4) * 100;
}

function isRating(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

/** Bands cover [0, 100]; out-of-range scores are clamped, not rejected. */
export function bandForScore(score: number): RiskBand {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    throw new RangeError('bandForScore requires a finite numeric score');
  }
  const clamped = Math.min(100, Math.max(0, score));
  for (const band of RISK_BANDS) {
    if (clamped < band.max) {
      return band;
    }
  }
  // Exactly 100 falls in the top band, whose upper bound is inclusive.
  return RISK_BANDS[RISK_BANDS.length - 1];
}

/**
 * Explainable inherent-risk calculation. Missing or invalid factors are listed
 * in `missing` and yield a null score rather than being silently coerced to 0.
 * Valid factors still appear in `breakdown` so a partial view is auditable.
 */
export function calculateInherentRisk(factors: Partial<InherentFactors>): InherentRiskResult {
  const breakdown: RiskContribution[] = [];
  const missing: string[] = [];

  for (const key of FACTOR_KEYS) {
    const value = factors[key];
    if (value === undefined) {
      missing.push(`${key}: missing required 1-5 rating`);
      continue;
    }
    if (!isRating(value)) {
      missing.push(`${key}: invalid rating (expected an integer from 1 to 5, received ${String(value)})`);
      continue;
    }
    const weight = RISK_WEIGHTS[key];
    breakdown.push({
      key,
      label: FACTOR_LABELS[key],
      rating: value,
      weight,
      contribution: (normalizeRating(value) * weight) / 100,
    });
  }

  if (missing.length > 0 || breakdown.length !== FACTOR_KEYS.length) {
    return { score: null, band: null, breakdown, missing, calculationVersion: CALCULATION_VERSION };
  }

  const exactScore = breakdown.reduce((total, entry) => total + entry.contribution, 0);
  const score = round1(exactScore);
  return {
    score,
    band: bandForScore(score),
    breakdown,
    missing,
    calculationVersion: CALCULATION_VERSION,
  };
}

/**
 * Control effectiveness as a weighted percentage. N/A answers are excluded
 * from both numerator and denominator; yes=100, partial=50, no=0.
 */
export function calculateControlEffectiveness(
  answers: Array<{ weight: number; answer: 'yes' | 'partial' | 'no' | 'na' }>,
): ControlEffectivenessResult {
  let appliedWeight = 0;
  let excluded = 0;
  let weightedPoints = 0;
  let unusableAnswers = 0;

  for (const item of answers) {
    const weight = item.weight;
    if (item.answer === 'na') {
      excluded += Number.isFinite(weight) && weight > 0 ? weight : 0;
      unusableAnswers += 1;
      continue;
    }
    let points: number | null = null;
    switch (item.answer) {
      case 'yes':
        points = 100;
        break;
      case 'partial':
        points = 50;
        break;
      case 'no':
        points = 0;
        break;
      default:
        points = null;
        break;
    }
    if (points === null || typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0) {
      if (Number.isFinite(weight) && weight > 0) {
        excluded += weight;
      }
      unusableAnswers += 1;
      continue;
    }
    appliedWeight += weight;
    weightedPoints += weight * points;
  }

  if (appliedWeight === 0) {
    return {
      score: null,
      appliedWeight,
      excluded,
      detail:
        'No usable control answers were available: all answers were N/A or had invalid weights. Control effectiveness is not available; this is not evidence that controls failed.',
    };
  }

  const score = round1(Math.min(100, Math.max(0, weightedPoints / appliedWeight)));
  const excludedText =
    excluded > 0
      ? ` ${excluded} weight excluded (N/A or invalid), ${unusableAnswers} answer(s) unusable.`
      : ' No weight was excluded.';
  return {
    score,
    appliedWeight,
    excluded,
    detail: `Weighted average over ${appliedWeight} applied weight: ${score} out of 100.${excludedText}`,
  };
}

/**
 * Residual risk is a decision aid: inherent exposure reduced by control
 * effectiveness. Inputs are clamped to 0-100 so the result stays possible.
 */
export function calculateResidualRisk(
  inherentScore: number | null,
  controlScore: number | null,
): ResidualRiskResult {
  if (
    inherentScore === null ||
    controlScore === null ||
    typeof inherentScore !== 'number' ||
    typeof controlScore !== 'number' ||
    !Number.isFinite(inherentScore) ||
    !Number.isFinite(controlScore)
  ) {
    return {
      score: null,
      band: null,
      detail:
        'Residual risk is unavailable because inherent risk or control effectiveness is missing. Provide both inputs; no default value was assumed.',
    };
  }

  const inherent = Math.min(100, Math.max(0, inherentScore));
  const effectiveness = Math.min(100, Math.max(0, controlScore));
  const residual = Math.min(100, Math.max(0, inherent * (1 - effectiveness / 100)));
  const score = round1(residual);
  return {
    score,
    band: bandForScore(score),
    detail: `Decision aid only: inherent ${round1(inherent)} adjusted by ${round1(effectiveness)}% control effectiveness gives residual ${score} (clamped to 0-100). A human decides what, if anything, to do.`,
  };
}

/**
 * Evidence confidence measures the completeness/freshness of EVIDENCE
 * METADATA, not whether a control actually works. Missing, expired or unlinked
 * records are assurance gaps only.
 */
export function calculateEvidenceConfidence(items: EvidenceItem[]): EvidenceConfidenceResult {
  const asOf = new Date().toISOString();
  const asOfTime = Date.parse(asOf);
  const reasons: string[] = [];

  if (!Array.isArray(items) || items.length === 0) {
    return {
      score: 0,
      label: 'none',
      reasons: [
        'No evidence metadata recorded: assurance gap only; control effectiveness is undetermined, not failed.',
      ],
      asOf,
    };
  }

  let total = 0;
  let expiredCount = 0;
  let unlinkedCount = 0;
  const statuses = new Set<string>();

  for (const item of items) {
    let points = EVIDENCE_STATUS_POINTS[item.status];
    if (typeof points !== 'number' || !Number.isFinite(points)) {
      points = 0;
    }
    statuses.add(String(item.status));

    if (typeof item.validUntil === 'string') {
      const validTime = Date.parse(item.validUntil);
      if (Number.isFinite(validTime) && validTime < asOfTime) {
        points = Math.min(points, 20);
        expiredCount += 1;
      }
    }
    if (item.linked === false) {
      points = Math.min(points, 50);
      unlinkedCount += 1;
    }
    total += Math.min(100, Math.max(0, points));
  }

  const score = round1(total / items.length);
  if (expiredCount > 0) {
    reasons.push(
      `${expiredCount} evidence item(s) expired before the evaluation date: assurance gap only; freshness is reduced, control truth is undetermined.`,
    );
  }
  if (unlinkedCount > 0) {
    reasons.push(
      `${unlinkedCount} evidence item(s) are not linked to an assessment response: assurance gap only; coverage is reduced.`,
    );
  }
  if (expiredCount === 0 && unlinkedCount === 0) {
    reasons.push(
      `Evaluated ${items.length} evidence metadata record(s) with status(es): ${Array.from(statuses).sort().join(', ')}. Metadata is not proof that a control operates effectively.`,
    );
  }

  let label: string;
  if (score >= 80) {
    label = 'high';
  } else if (score >= 50) {
    label = 'moderate';
  } else if (score >= 20) {
    label = 'low';
  } else {
    label = 'very low';
  }

  return { score, label, reasons, asOf };
}

/**
 * Deterministic resilience readiness rules:
 *  - no continuity plan => not_ready
 *  - approved plan + a passing exercise within 12 months + an RTO => ready
 *  - anything else well-formed => needs_attention
 *  - contradictory or invalid data => unknown
 * Readiness is an indication from records only; it never guarantees recovery.
 */
export function assessResilience(record: ResilienceRecord): ResilienceResult {
  const reasons: string[] = [];

  if (!record || typeof record !== 'object') {
    return { status: 'unknown', reasons: ['No resilience record was supplied; readiness is undetermined.'] };
  }

  const plan = record.continuityPlanStatus;
  if (plan === 'none') {
    reasons.push('No continuity plan is recorded; readiness cannot be demonstrated.');
    return { status: 'not_ready', reasons };
  }
  if (plan !== 'draft' && plan !== 'approved') {
    reasons.push('Continuity plan status is unrecognized; readiness is undetermined.');
    return { status: 'unknown', reasons };
  }

  const exerciseDate = record.lastExerciseDate;
  const exerciseTime = typeof exerciseDate === 'string' ? Date.parse(exerciseDate) : Number.NaN;
  const hasOutcome = typeof record.lastExerciseOutcome === 'string';

  if (hasOutcome && !Number.isFinite(exerciseTime)) {
    reasons.push('An exercise outcome is recorded without a valid exercise date; readiness is undetermined.');
    return { status: 'unknown', reasons };
  }

  const rto = record.rtoHours;
  const hasRto = typeof rto === 'number';
  if (hasRto && (!Number.isFinite(rto) || rto < 0)) {
    reasons.push('The recovery time objective is invalid; readiness is undetermined.');
    return { status: 'unknown', reasons };
  }

  if (plan === 'draft') {
    reasons.push('The continuity plan is still in draft; a finalized plan is required.');
    return { status: 'needs_attention', reasons };
  }
  reasons.push('A finalized continuity plan is recorded.');

  if (!hasOutcome) {
    reasons.push('No exercise outcome is recorded; readiness is unverified.');
    return { status: 'needs_attention', reasons };
  }

  const exerciseAge = Date.now() - exerciseTime;
  if (!Number.isFinite(exerciseAge) || exerciseAge > TWELVE_MONTHS_MS) {
    reasons.push('The last recorded exercise is older than 12 months or has an invalid date.');
    return { status: 'needs_attention', reasons };
  }
  if (record.lastExerciseOutcome !== 'pass') {
    reasons.push(`The last exercise outcome was '${String(record.lastExerciseOutcome)}' rather than a pass.`);
    return { status: 'needs_attention', reasons };
  }
  reasons.push('A passing exercise is recorded within the last 12 months.');

  if (!hasRto) {
    reasons.push('No recovery time objective is recorded.');
    return { status: 'needs_attention', reasons };
  }
  reasons.push(`A recovery time objective of ${String(rto)} hour(s) is recorded.`);

  if (Array.isArray(record.gaps) && record.gaps.length > 0) {
    reasons.push(`Known gaps are recorded: ${record.gaps.join('; ')}.`);
  }
  reasons.push('Readiness reflects documented records only and does not guarantee recovery.');
  return { status: 'ready', reasons };
}
