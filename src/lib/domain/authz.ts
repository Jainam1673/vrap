/**
 * VRAP role/permission matrix. This is a pure helper: it MUST be paired with
 * server-side verification of the caller's role (from a trusted source) and
 * database RLS. Hiding a button is never authorization.
 *
 * Vendor representatives may update only their own assigned responses; the
 * ownership check belongs in the data layer, not in this matrix.
 */

export type Role = 'administrator' | 'reviewer' | 'approver' | 'vendor_representative';

export type Permission =
  | 'vendor.create'
  | 'vendor.update'
  | 'assessment.issue'
  | 'response.update'
  | 'evidence.review'
  | 'resilience.update'
  | 'finding.create'
  | 'recommendation.submit'
  | 'decision.record'
  | 'exception.propose'
  | 'exception.decide'
  | 'report.view'
  | 'audit.view';

const ALL_PERMISSIONS: readonly Permission[] = [
  'vendor.create',
  'vendor.update',
  'assessment.issue',
  'response.update',
  'evidence.review',
  'resilience.update',
  'finding.create',
  'recommendation.submit',
  'decision.record',
  'exception.propose',
  'exception.decide',
  'report.view',
  'audit.view',
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  administrator: ALL_PERMISSIONS,
  reviewer: [
    'vendor.create',
    'vendor.update',
    'assessment.issue',
    'evidence.review',
    'resilience.update',
    'finding.create',
    'recommendation.submit',
    'exception.propose',
    'report.view',
    'audit.view',
  ],
  approver: ['decision.record', 'exception.decide', 'report.view', 'audit.view'],
  vendor_representative: ['response.update'],
};

export function can(role: Role, permission: Permission): boolean {
  const permissions = ROLE_PERMISSIONS[role];
  return permissions !== undefined && permissions.includes(permission);
}

/** Throws exactly Error('FORBIDDEN') when the role lacks the permission. */
export function assertCan(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw new Error('FORBIDDEN');
  }
}

/** Internal staff roles, as opposed to an external supplier account. */
export function isInternalRole(role: Role): boolean {
  return role !== 'vendor_representative';
}
