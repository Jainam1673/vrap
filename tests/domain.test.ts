import { describe, expect, it } from 'bun:test';

import {
  RISK_BANDS,
  RISK_WEIGHTS,
  assessResilience,
  bandForScore,
  calculateControlEffectiveness,
  calculateEvidenceConfidence,
  calculateInherentRisk,
  calculateResidualRisk,
  type InherentFactors,
} from '../src/lib/domain/scoring';
import { ROLE_PERMISSIONS, assertCan, can, isInternalRole, type Permission, type Role } from '../src/lib/domain/authz';
import { assessmentCompleteness, canTransition } from '../src/lib/domain/workflow';
import {
  actionSchema,
  decisionSchema,
  evidenceSchema,
  exceptionSchema,
  responseUpdateSchema,
  vendorSchema,
} from '../src/lib/domain/validation';

const ALL_FIVE: InherentFactors = {
  serviceCriticality: 3,
  dataSensitivity: 3,
  systemAccess: 3,
  dependencyConcentration: 3,
  geographicExposure: 3,
};

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const OTHER_UUID = '123e4567-e89b-12d3-a456-426614174001';

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

describe('inherent risk formula and bands', () => {
  it('uses weights that total exactly 100 with the documented keys', () => {
    const weights = Object.values(RISK_WEIGHTS);
    expect(weights.reduce((sum, value) => sum + value, 0)).toBe(100);
    expect(RISK_WEIGHTS.serviceCriticality).toBe(30);
    expect(RISK_WEIGHTS.dataSensitivity).toBe(25);
    expect(RISK_WEIGHTS.systemAccess).toBe(20);
    expect(RISK_WEIGHTS.dependencyConcentration).toBe(15);
    expect(RISK_WEIGHTS.geographicExposure).toBe(10);
    expect(Object.keys(RISK_WEIGHTS)).toHaveLength(5);
  });

  it('documents five bands with tested upper bounds', () => {
    expect(RISK_BANDS.map((band) => band.key)).toEqual(['low', 'moderate', 'elevated', 'high', 'critical']);
    expect(RISK_BANDS.map((band) => band.max)).toEqual([20, 40, 60, 80, 100]);
  });

  it('assigns every boundary to the correct band', () => {
    expect(bandForScore(0).key).toBe('low');
    expect(bandForScore(19.9).key).toBe('low');
    expect(bandForScore(20).key).toBe('moderate');
    expect(bandForScore(39.9).key).toBe('moderate');
    expect(bandForScore(40).key).toBe('elevated');
    expect(bandForScore(59.9).key).toBe('elevated');
    expect(bandForScore(60).key).toBe('high');
    expect(bandForScore(79.9).key).toBe('high');
    expect(bandForScore(80).key).toBe('critical');
    expect(bandForScore(100).key).toBe('critical');
  });

  it('clamps out-of-range scores and rejects non-finite scores', () => {
    expect(bandForScore(-5).key).toBe('low');
    expect(bandForScore(500).key).toBe('critical');
    expect(() => bandForScore(Number.NaN)).toThrow(RangeError);
  });

  it('maps rating 1 to 0 and rating 5 to 100', () => {
    const min = calculateInherentRisk({
      serviceCriticality: 1,
      dataSensitivity: 1,
      systemAccess: 1,
      dependencyConcentration: 1,
      geographicExposure: 1,
    });
    const max = calculateInherentRisk({
      serviceCriticality: 5,
      dataSensitivity: 5,
      systemAccess: 5,
      dependencyConcentration: 5,
      geographicExposure: 5,
    });
    expect(min.score).toBe(0);
    expect(min.band?.key).toBe('low');
    expect(max.score).toBe(100);
    expect(max.band?.key).toBe('critical');
  });

  it('produces a reproducible, explainable breakdown', () => {
    const result = calculateInherentRisk(ALL_FIVE);
    expect(result.score).toBe(50);
    expect(result.band?.key).toBe('elevated');
    expect(result.calculationVersion).toBe('illustrative-v1');
    expect(result.breakdown).toHaveLength(5);
    expect(result.breakdown[0]?.key).toBe('serviceCriticality');
    expect(result.breakdown[0]?.label).toBe('Service criticality');
    expect(result.breakdown[0]?.rating).toBe(3);
    expect(result.breakdown[0]?.weight).toBe(30);
    expect(result.breakdown[0]?.contribution).toBe(15);
    const summed = result.breakdown.reduce((total, entry) => total + entry.contribution, 0);
    expect(Math.abs(summed - (result.score ?? -1))).toBeLessThanOrEqual(0.05);
  });

  it('rounds the aggregate to one decimal', () => {
    const result = calculateInherentRisk({
      serviceCriticality: 2,
      dataSensitivity: 3,
      systemAccess: 3,
      dependencyConcentration: 3,
      geographicExposure: 3,
    });
    expect(result.score).toBe(42.5);
    expect(result.band?.key).toBe('elevated');
  });

  it('rejects 0, 6, fractional and NaN ratings without coercing them to zero', () => {
    for (const bad of [0, 6, 1.5, Number.NaN]) {
      const result = calculateInherentRisk({ ...ALL_FIVE, serviceCriticality: bad });
      expect(result.score).toBeNull();
      expect(result.band).toBeNull();
      expect(result.breakdown).toHaveLength(4);
      expect(result.missing.some((message) => message.includes('serviceCriticality'))).toBe(true);
      expect(result.missing.some((message) => message.includes('invalid'))).toBe(true);
    }
  });

  it('reports missing factors explicitly while keeping valid breakdown entries', () => {
    const partial = { ...ALL_FIVE };
    delete (partial as Partial<typeof ALL_FIVE>).geographicExposure;
    const result = calculateInherentRisk(partial);
    expect(result.score).toBeNull();
    expect(result.band).toBeNull();
    expect(result.breakdown).toHaveLength(4);
    expect(result.breakdown.some((entry) => entry.key === 'geographicExposure')).toBe(false);
    expect(result.missing).toHaveLength(1);
    expect(result.missing[0]).toContain('geographicExposure');
    expect(result.missing[0]).toContain('missing');
  });
});

describe('control effectiveness', () => {
  it('maps yes, partial and no to a weighted percentage', () => {
    expect(calculateControlEffectiveness([{ weight: 100, answer: 'yes' }]).score).toBe(100);
    expect(calculateControlEffectiveness([{ weight: 100, answer: 'no' }]).score).toBe(0);
    expect(calculateControlEffectiveness([{ weight: 100, answer: 'partial' }]).score).toBe(50);
  });

  it('excludes N/A answers from numerator and denominator', () => {
    const result = calculateControlEffectiveness([
      { weight: 50, answer: 'yes' },
      { weight: 25, answer: 'partial' },
      { weight: 25, answer: 'na' },
    ]);
    expect(result.score).toBe(83.3);
    expect(result.appliedWeight).toBe(75);
    expect(result.excluded).toBe(25);
    expect(result.detail).toContain('excluded');
  });

  it('returns null when every answer is N/A', () => {
    const result = calculateControlEffectiveness([{ weight: 40, answer: 'na' }, { weight: 60, answer: 'na' }]);
    expect(result.score).toBeNull();
    expect(result.appliedWeight).toBe(0);
    expect(result.excluded).toBe(100);
    expect(result.detail).toContain('not available');
  });

  it('excludes invalid weights instead of dividing by zero', () => {
    const result = calculateControlEffectiveness([
      { weight: -5, answer: 'yes' },
      { weight: Number.NaN, answer: 'yes' },
      { weight: 100, answer: 'no' },
    ]);
    expect(result.score).toBe(0);
    expect(result.appliedWeight).toBe(100);
  });
});

describe('residual risk', () => {
  it('reduces inherent risk by control effectiveness', () => {
    const result = calculateResidualRisk(60, 50);
    expect(result.score).toBe(30);
    expect(result.band?.key).toBe('moderate');
    expect(result.detail).toContain('Decision aid only');
  });

  it('propagates null inputs instead of assuming defaults', () => {
    for (const inputs of [[null, 50], [60, null], [null, null]] as const) {
      const result = calculateResidualRisk(inputs[0], inputs[1]);
      expect(result.score).toBeNull();
      expect(result.band).toBeNull();
      expect(result.detail).toContain('unavailable');
    }
  });

  it('clamps impossible values into the 0-100 range', () => {
    expect(calculateResidualRisk(150, -50).score).toBe(100);
    expect(calculateResidualRisk(60, 200).score).toBe(0);
    expect(calculateResidualRisk(100, 0).score).toBe(100);
  });
});

describe('evidence confidence', () => {
  it('reports an empty set as an assurance gap only', () => {
    const result = calculateEvidenceConfidence([]);
    expect(result.score).toBe(0);
    expect(result.label).toBe('none');
    expect(result.reasons.some((reason) => reason.includes('assurance gap only'))).toBe(true);
    expect(Number.isFinite(Date.parse(result.asOf))).toBe(true);
  });

  it('scores status values deterministically', () => {
    expect(calculateEvidenceConfidence([{ status: 'verified', validUntil: null, linked: true }]).score).toBe(100);
    expect(calculateEvidenceConfidence([{ status: 'submitted', validUntil: null, linked: true }]).score).toBe(70);
    expect(calculateEvidenceConfidence([{ status: 'clarification', validUntil: null, linked: true }]).score).toBe(40);
    expect(calculateEvidenceConfidence([{ status: 'rejected', validUntil: null, linked: true }]).score).toBe(10);
  });

  it('caps expired and unlinked items and explains each cap', () => {
    const expired = calculateEvidenceConfidence([
      { status: 'verified', validUntil: '2000-01-01', linked: true },
    ]);
    expect(expired.score).toBe(20);
    expect(expired.reasons.some((reason) => reason.includes('expired'))).toBe(true);
    expect(expired.reasons.some((reason) => reason.includes('assurance gap only'))).toBe(true);

    const unlinked = calculateEvidenceConfidence([
      { status: 'verified', validUntil: '2999-01-01', linked: false },
    ]);
    expect(unlinked.score).toBe(50);
    expect(unlinked.reasons.some((reason) => reason.includes('not linked'))).toBe(true);
    expect(unlinked.reasons.some((reason) => reason.includes('assurance gap only'))).toBe(true);
  });

  it('averages mixed items and never calls missing evidence a failed control', () => {
    const result = calculateEvidenceConfidence([
      { status: 'verified', validUntil: '2999-01-01', linked: true },
      { status: 'submitted', validUntil: '2999-01-01', linked: true },
    ]);
    expect(result.score).toBe(85);
    expect(result.label).toBe('high');
    expect(result.reasons.join(' ')).not.toContain('compliant');
    expect(result.reasons.join(' ')).not.toContain('approved');
  });
});

describe('resilience readiness', () => {
  it('is not ready when no continuity plan exists', () => {
    const result = assessResilience({
      continuityPlanStatus: 'none',
      lastExerciseDate: daysAgo(30),
      lastExerciseOutcome: 'pass',
      rtoHours: 8,
    });
    expect(result.status).toBe('not_ready');
    expect(result.reasons.join(' ')).toContain('No continuity plan');
  });

  it('needs attention for a draft plan, an old exercise, a failure or no RTO', () => {
    expect(
      assessResilience({
        continuityPlanStatus: 'draft',
        lastExerciseDate: daysAgo(30),
        lastExerciseOutcome: 'pass',
        rtoHours: 8,
      }).status,
    ).toBe('needs_attention');
    expect(
      assessResilience({
        continuityPlanStatus: 'approved',
        lastExerciseDate: daysAgo(500),
        lastExerciseOutcome: 'pass',
        rtoHours: 8,
      }).status,
    ).toBe('needs_attention');
    expect(
      assessResilience({
        continuityPlanStatus: 'approved',
        lastExerciseDate: daysAgo(30),
        lastExerciseOutcome: 'fail',
        rtoHours: 8,
      }).status,
    ).toBe('needs_attention');
    expect(
      assessResilience({
        continuityPlanStatus: 'approved',
        lastExerciseDate: daysAgo(30),
        lastExerciseOutcome: 'pass',
        rtoHours: null,
      }).status,
    ).toBe('needs_attention');
    expect(
      assessResilience({
        continuityPlanStatus: 'approved',
        lastExerciseDate: null,
        lastExerciseOutcome: null,
        rtoHours: 8,
      }).status,
    ).toBe('needs_attention');
  });

  it('is ready only with a finalized plan, recent pass and an RTO', () => {
    const result = assessResilience({
      continuityPlanStatus: 'approved',
      lastExerciseDate: daysAgo(60),
      lastExerciseOutcome: 'pass',
      rtoHours: 4,
      gaps: [],
    });
    expect(result.status).toBe('ready');
    expect(result.reasons.join(' ')).toContain('does not guarantee recovery');
    expect(result.reasons.join(' ')).not.toContain('compliant');
  });

  it('returns unknown for contradictory or invalid data', () => {
    expect(
      assessResilience({
        continuityPlanStatus: 'approved',
        lastExerciseDate: null,
        lastExerciseOutcome: 'pass',
        rtoHours: 8,
      }).status,
    ).toBe('unknown');
    expect(
      assessResilience({
        continuityPlanStatus: 'approved',
        lastExerciseDate: daysAgo(30),
        lastExerciseOutcome: 'pass',
        rtoHours: -1,
      }).status,
    ).toBe('unknown');
  });
});

describe('role permissions', () => {
  const allPermissions: readonly Permission[] = Object.values(ROLE_PERMISSIONS.administrator);
  const roles: readonly Role[] = ['administrator', 'reviewer', 'approver', 'vendor_representative'];

  it('grants the administrator every permission', () => {
    for (const permission of allPermissions) {
      expect(can('administrator', permission)).toBe(true);
    }
    expect(allPermissions).toHaveLength(13);
  });

  it('allows reviewer intake, evidence, recommendation and audit work', () => {
    expect(can('reviewer', 'vendor.create')).toBe(true);
    expect(can('reviewer', 'assessment.issue')).toBe(true);
    expect(can('reviewer', 'evidence.review')).toBe(true);
    expect(can('reviewer', 'resilience.update')).toBe(true);
    expect(can('reviewer', 'finding.create')).toBe(true);
    expect(can('reviewer', 'recommendation.submit')).toBe(true);
    expect(can('reviewer', 'exception.propose')).toBe(true);
    expect(can('reviewer', 'report.view')).toBe(true);
    expect(can('reviewer', 'audit.view')).toBe(true);
  });

  it('denies reviewer approver-only actions', () => {
    expect(can('reviewer', 'decision.record')).toBe(false);
    expect(can('reviewer', 'exception.decide')).toBe(false);
    expect(can('reviewer', 'response.update')).toBe(false);
  });

  it('denies approver response edits but allows human decisions', () => {
    expect(can('approver', 'response.update')).toBe(false);
    expect(can('approver', 'decision.record')).toBe(true);
    expect(can('approver', 'exception.decide')).toBe(true);
    expect(can('approver', 'report.view')).toBe(true);
    expect(can('approver', 'audit.view')).toBe(true);
    expect(can('approver', 'vendor.create')).toBe(false);
  });

  it('limits vendor representatives to their own response updates', () => {
    expect(can('vendor_representative', 'response.update')).toBe(true);
    expect(can('vendor_representative', 'report.view')).toBe(false);
    expect(can('vendor_representative', 'audit.view')).toBe(false);
    expect(can('vendor_representative', 'decision.record')).toBe(false);
    expect(can('vendor_representative', 'exception.propose')).toBe(false);
    expect(can('vendor_representative', 'vendor.update')).toBe(false);
  });

  it('throws FORBIDDEN from assertCan on denied paths only', () => {
    expect(() => assertCan('vendor_representative', 'report.view')).toThrow('FORBIDDEN');
    expect(() => assertCan('reviewer', 'decision.record')).toThrow('FORBIDDEN');
    expect(() => assertCan('approver', 'response.update')).toThrow('FORBIDDEN');
    expect(() => assertCan('reviewer', 'evidence.review')).not.toThrow();
    expect(() => assertCan('administrator', 'decision.record')).not.toThrow();
  });

  it('treats only internal staff as internal roles', () => {
    for (const role of roles) {
      expect(isInternalRole(role)).toBe(role !== 'vendor_representative');
    }
  });
});

describe('input validation schemas', () => {
  const validVendor = {
    name: 'Example Supplies Ltd',
    serviceCriticality: 4,
    dataSensitivity: 3,
    systemAccess: 2,
    geographicExposure: 5,
  } as const;

  it('accepts the camelCase 1-5 rating fields used by createVendor and exposes them on parsed.data', () => {
    const parsed = vendorSchema.safeParse(validVendor);
    expect(parsed.success).toBe(true);
    if (!parsed.success) throw new Error('Expected valid vendor input');
    expect(parsed.data.serviceCriticality).toBe(4);
    expect(parsed.data.dataSensitivity).toBe(3);
    expect(parsed.data.systemAccess).toBe(2);
    expect(parsed.data.geographicExposure).toBe(5);

    const withDefaults = vendorSchema.safeParse({ name: 'Default Vendor' });
    expect(withDefaults.success).toBe(true);
    if (!withDefaults.success) throw new Error('Expected default ratings to be accepted');
    expect(withDefaults.data.serviceCriticality).toBe(1);
    expect(withDefaults.data.dataSensitivity).toBe(1);
    expect(withDefaults.data.systemAccess).toBe(1);
    expect(withDefaults.data.geographicExposure).toBe(1);
  });

  it('rejects out-of-range or fractional ratings and unknown vendor fields', () => {
    for (const bad of [0, 6, 1.5]) {
      expect(vendorSchema.safeParse({ ...validVendor, serviceCriticality: bad }).success).toBe(false);
      expect(vendorSchema.safeParse({ ...validVendor, geographicExposure: bad }).success).toBe(false);
    }
    expect(vendorSchema.safeParse({ ...validVendor, role: 'administrator' }).success).toBe(false);
    expect(vendorSchema.safeParse({ ...validVendor, criticality: 'urgent' }).success).toBe(false);
  });

  it('accepts deterministic fixture-style identifiers and rejects malformed identifiers', () => {
    const fixtureId = '50000000-0000-0000-0000-000000000002';
    expect(responseUpdateSchema.safeParse({ assessmentId: fixtureId, questionId: fixtureId, answer: 'yes' }).success).toBe(true);
    expect(responseUpdateSchema.safeParse({ assessmentId: 'not-a-uuid', questionId: fixtureId, answer: 'yes' }).success).toBe(false);
  });

  it('requires UUIDs and an enumerated answer for response updates', () => {
    expect(responseUpdateSchema.safeParse({ assessmentId: UUID, questionId: OTHER_UUID, answer: 'partial' }).success).toBe(true);
    expect(responseUpdateSchema.safeParse({ assessmentId: 'not-a-uuid', questionId: OTHER_UUID, answer: 'yes' }).success).toBe(false);
    expect(responseUpdateSchema.safeParse({ assessmentId: UUID, questionId: OTHER_UUID }).success).toBe(false);
    expect(responseUpdateSchema.safeParse({ assessmentId: UUID, questionId: OTHER_UUID, answer: 'auto-approve' }).success).toBe(false);
  });

  it('treats evidence as metadata with valid dates and UUID references', () => {
    const evidence = {
      vendorId: UUID,
      title: 'SOC 2 report',
      type: 'audit_report',
      filenameReference: 'soc2-2026.pdf',
      owner: 'Example Supplies',
      validUntil: '2027-01-01',
    } as const;
    expect(evidenceSchema.safeParse(evidence).success).toBe(true);
    expect(evidenceSchema.safeParse({ ...evidence, validUntil: 'not-a-date' }).success).toBe(false);
    expect(evidenceSchema.safeParse({ ...evidence, uploaded: true }).success).toBe(false);
  });

  it('requires a human decision with rationale', () => {
    const decision = { assessmentId: UUID, decision: 'conditional', rationale: 'Compensating controls noted.' } as const;
    expect(decisionSchema.safeParse(decision).success).toBe(true);
    expect(decisionSchema.safeParse({ assessmentId: UUID, decision: 'conditional' }).success).toBe(false);
    expect(decisionSchema.safeParse({ ...decision, decision: 'auto-approved' }).success).toBe(false);
    expect(decisionSchema.safeParse({ ...decision, reassessmentHorizonDays: 0 }).success).toBe(false);
  });

  it('requires an exception title, rationale, controls and an expiry date', () => {
    const exception = {
      vendorId: UUID,
      title: 'Single-source hosting',
      rationale: 'Temporary single-source dependency.',
      compensatingControls: 'Secondary supplier qualified; monthly monitoring.',
      expiryDate: '2027-01-01',
    } as const;
    expect(exceptionSchema.safeParse(exception).success).toBe(true);
    expect(exceptionSchema.safeParse({ ...exception, expiryDate: 'not-a-date' }).success).toBe(false);
    expect(exceptionSchema.safeParse({ ...exception, compControls: 'x' }).success).toBe(false);
  });

  it('enforces assessment state transitions and completeness', () => {
    expect(canTransition('draft', 'vendor_complete')).toBe(true);
    expect(canTransition('vendor_complete', 'in_review')).toBe(true);
    expect(canTransition('in_review', 'decision')).toBe(true);
    expect(canTransition('decision', 'draft')).toBe(false);
    expect(canTransition('draft', 'decision')).toBe(false);
    const incomplete = assessmentCompleteness([
      { questionId: 'a', prompt: 'Q1', answer: 'yes' },
      { questionId: 'b', prompt: 'Q2', answer: null },
    ]);
    expect(incomplete.complete).toBe(false);
    expect(incomplete.missing).toEqual(['Q2']);
    const complete = assessmentCompleteness([{ questionId: 'a', prompt: 'Q1', answer: 'na' }]);
    expect(complete.complete).toBe(true);
    expect(assessmentCompleteness([]).complete).toBe(false);
  });

  it('requires owned, due-dated actions with a vendor UUID', () => {
    const action = {
      vendorId: UUID,
      title: 'Qualify secondary supplier',
      ownerName: 'Example Owner',
      dueDate: '2027-03-01',
    } as const;
    expect(actionSchema.safeParse(action).success).toBe(true);
    expect(actionSchema.safeParse({ ...action, vendorId: 'not-a-uuid' }).success).toBe(false);
    expect(actionSchema.safeParse({ ...action, dueDate: '2027-02-30' }).success).toBe(false);
  });
});
