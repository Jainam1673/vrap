import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import type { Role } from "@/lib/domain/authz";
import type {
  ActionRow,
  AssessmentRow,
  AuditEventRow,
  BusinessServiceRow,
  DependencyRow,
  EvidenceRow,
  ExceptionRow,
  FindingRow,
  QuestionRow,
  ResilienceRow,
  ResponseEvidenceRow,
  ResponseRow,
  RiskScoreRow,
  VendorRow,
} from "@/lib/supabase/database.types";

export function isConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

type QueryResult<T> =
  | PromiseLike<{ data: T | null; error: { message: string } | null }>
  | { data: T | null; error: { message: string } | null };

async function unwrap<T>(result: QueryResult<T>): Promise<T> {
  const resolved = await result;
  if (resolved.error) throw new Error(resolved.error.message);
  if (resolved.data === null) throw new Error("No data returned by the database.");
  return resolved.data;
}

async function unwrapList<T>(result: QueryResult<T[]>): Promise<T[]> {
  const resolved = await result;
  if (resolved.error) throw new Error(resolved.error.message);
  return resolved.data ?? [];
}

export type DashboardData = {
  vendorCount: number;
  highPriorityVendors: VendorRow[];
  overdueAssessments: Array<AssessmentRow & { vendor: { name: string } | null }>;
  overdueActions: Array<ActionRow & { vendor: { name: string } | null }>;
  staleEvidence: EvidenceRow[];
  pendingDecisions: Array<AssessmentRow & { vendor: { name: string } | null }>;
  reassessmentsDue: VendorRow[];
  recentAudit: AuditEventRow[];
  riskTiers: Array<{ band: string; count: number }>;
  riskPosture: Array<{ vendorId: string; name: string; score: number; band: string }>;
  factorProfile: Array<{ key: string; label: string; average: number }>;
  auditTrend: Array<{ date: string; count: number }>;
  vendorFactors: Array<{ id: string; name: string; serviceCriticality: number; dataSensitivity: number; systemAccess: number; geographicExposure: number; band: string | null }>;
  generatedAt: string;
  resilienceWatch: Array<{ vendorId: string; name: string; status: string }>;
  openFindings: number;
  scoped: boolean;
};

/**
 * Triage queries. Vendor representatives receive only their assigned slice;
 * RLS enforces this at the database as well.
 */
export async function getDashboardData(role: Role): Promise<DashboardData> {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const staleBefore = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);

  if (role === "vendor_representative") {
    const [vendors, assessments, actions, evidence] = await Promise.all([
      unwrapList(supabase.from("vendor").select("*")),
      unwrapList(
        supabase
          .from("assessment")
          .select("*, vendor(name)")
          .in("status", ["draft", "vendor_complete", "in_review"]),
      ),
      unwrapList(
        supabase.from("remediation_action").select("*, vendor(name)").in("status", ["open", "in_progress"]),
      ),
      unwrapList(supabase.from("evidence").select("*").lt("valid_until", staleBefore)),
    ]);
    return {
      vendorCount: vendors.length,
      highPriorityVendors: [],
      overdueAssessments: assessments.filter((a) => a.due_date && a.due_date < today),
      overdueActions: actions.filter((a) => a.due_date && a.due_date < today),
      staleEvidence: evidence,
      pendingDecisions: [],
      reassessmentsDue: vendors.filter((v) => v.next_reassessment_date && v.next_reassessment_date <= today),
      recentAudit: [],
      riskTiers: [],
      riskPosture: [],
      factorProfile: [],
      auditTrend: [],
      vendorFactors: [],
      resilienceWatch: [],
      generatedAt: new Date().toISOString(),
      openFindings: 0,
      scoped: true,
    };
  }

  const [vendors, assessments, actions, evidence, decisions, due, audit, scores, resilience, findings, assessmentsForPosture, auditAll] = await Promise.all([
    unwrapList(supabase.from("vendor").select("*")),
    unwrapList(supabase.from("assessment").select("*, vendor(name)").in("status", ["draft", "vendor_complete"])),
    unwrapList(supabase.from("remediation_action").select("*, vendor(name)").in("status", ["open", "in_progress"])),
    unwrapList(supabase.from("evidence").select("*").or(`valid_until.lt.${staleBefore},valid_until.is.null`)),
    unwrapList(supabase.from("assessment").select("*, vendor(name)").eq("status", "decision")),
    unwrapList(supabase.from("vendor").select("*").lte("next_reassessment_date", today)),
    unwrapList(
      supabase.from("audit_event").select("*").order("created_at", { ascending: false }).limit(12),
    ),
    unwrapList(
      supabase
        .from("risk_score_record")
        .select("assessment_id, inherent_score, inherent_band")
        .order("created_at", { ascending: false }),
    ),
    unwrapList(supabase.from("resilience_record").select("vendor_id, readiness_status")),
    unwrapList(supabase.from("finding").select("id").neq("status", "closed")),
    unwrapList(supabase.from("assessment").select("id, vendor_id")),
    unwrapList(supabase.from("audit_event").select("created_at").order("created_at", { ascending: false }).limit(200)),
  ]);

  const tierCounts = new Map<string, number>();
  for (const score of scores) {
    if (!score.inherent_band) continue;
    tierCounts.set(score.inherent_band, (tierCounts.get(score.inherent_band) ?? 0) + 1);
  }
  const byVendor = new Map(vendors.map((vendor) => [vendor.id, vendor.name]));

  const factorDefinitions = [
    ["service_criticality", "Service criticality"],
    ["data_sensitivity", "Data sensitivity"],
    ["system_access", "System access"],
    ["geographic_exposure", "Geographic exposure"],
  ] as const;
  const factorProfile = factorDefinitions.map(([key, label]) => {
    const total = vendors.reduce((sum, vendor) => sum + Number(vendor[key]), 0);
    return { key, label, average: vendors.length ? Math.round((total / vendors.length) * 10) / 10 : 0 };
  });

  const auditCounts = new Map<string, number>();
  for (const event of auditAll) {
    const day = event.created_at.slice(0, 10);
    auditCounts.set(day, (auditCounts.get(day) ?? 0) + 1);
  }
  const auditTrend = Array.from(auditCounts, ([date, count]) => ({ date: date.slice(5), count }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);
  const assessmentById = new Map(
    (assessmentsForPosture ?? []).map((a) => [a.id, a.vendor_id]),
  );
  const bandByVendor = new Map<string, string>();
  for (const score of scores) {
    if (!score.inherent_band) continue;
    const vendorId = assessmentById.get(score.assessment_id);
    if (vendorId) bandByVendor.set(vendorId, score.inherent_band);
  }
  const vendorFactors = vendors.map((vendor) => ({
    id: vendor.id,
    name: vendor.name,
    serviceCriticality: Number(vendor.service_criticality),
    dataSensitivity: Number(vendor.data_sensitivity),
    systemAccess: Number(vendor.system_access),
    geographicExposure: Number(vendor.geographic_exposure),
    band: bandByVendor.get(vendor.id) ?? null,
  }));

  const watch = resilience
    .filter((record) => record.readiness_status !== "ready")
    .map((record) => ({
      vendorId: record.vendor_id,
      name: byVendor.get(record.vendor_id) ?? "Unknown vendor",
      status: record.readiness_status,
    }));

  return {
    vendorCount: vendors.length,
    highPriorityVendors: [],
    overdueAssessments: assessments.filter((a) => a.due_date && a.due_date < today),
    overdueActions: actions.filter((a) => a.due_date && a.due_date < today),
    staleEvidence: evidence.filter((e) => e.valid_until !== null && e.valid_until < staleBefore),
    pendingDecisions: decisions,
    reassessmentsDue: due,
    recentAudit: audit,
    riskTiers: Array.from(tierCounts, ([band, count]) => ({ band, count })),
    factorProfile,
    auditTrend,
    vendorFactors,
    generatedAt: new Date().toISOString(),
    riskPosture: (() => {
      const seen = new Set<string>();
      const posture: Array<{ vendorId: string; name: string; score: number; band: string }> = [];
      for (const score of scores) {
        if (score.inherent_score === null || !score.inherent_band) continue;
        const vendorId = assessmentById.get(score.assessment_id);
        if (!vendorId || seen.has(vendorId)) continue;
        seen.add(vendorId);
        posture.push({
          vendorId,
          name: byVendor.get(vendorId) ?? "Unknown vendor",
          score: Number(score.inherent_score),
          band: score.inherent_band,
        });
        if (posture.length === 8) break;
      }
      return posture;
    })(),
    resilienceWatch: watch,
    openFindings: findings.length,
    scoped: false,
  };
}

export async function getVendors() {
  const supabase = await createClient();
  const [vendors, scores, assessments] = await Promise.all([
    unwrapList(supabase.from("vendor").select("*").order("name")),
    unwrapList(supabase.from("risk_score_record").select("assessment_id, inherent_score, inherent_band")),
    unwrapList(supabase.from("assessment").select("id, vendor_id, version")),
  ]);
  return vendors.map((vendor) => {
    const versions = assessments.filter((a) => a.vendor_id === vendor.id);
    const latest = versions.sort((a, b) => b.version - a.version)[0];
    const score = scores.find((s) => s.assessment_id === latest?.id);
    return {
      ...vendor,
      riskScore: score?.inherent_score ?? null,
      riskBand: score?.inherent_band ?? null,
    };
  });
}

export async function getVendor(id: string): Promise<VendorRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vendor").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function getVendorContext(id: string) {
  const supabase = await createClient();
  const [vendor, dependencies, services, evidence, resilience, findings, actions, exceptions, assessments, triggers, audit] =
    await Promise.all([
      supabase.from("vendor").select("*").eq("id", id).maybeSingle(),
      supabase.from("vendor_service_dependency").select("*").eq("vendor_id", id),
      supabase.from("business_service").select("*"),
      supabase.from("evidence").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
      supabase.from("resilience_record").select("*").eq("vendor_id", id).maybeSingle(),
      supabase.from("finding").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
      supabase.from("remediation_action").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
      supabase.from("risk_exception").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
      supabase.from("assessment").select("*").eq("vendor_id", id).order("version", { ascending: false }),
      supabase.from("reassessment_trigger").select("*").eq("vendor_id", id).order("created_at", { ascending: false }),
      supabase
        .from("audit_event")
        .select("*")
        .eq("entity_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const firstError = [vendor, dependencies, services, evidence, resilience, findings, actions, exceptions, assessments, triggers, audit].find(
    (r) => r.error,
  );
  if (firstError?.error) throw new Error(firstError.error.message);

  const allServices = (services.data ?? []) as BusinessServiceRow[];
  const deps = (dependencies.data ?? []) as DependencyRow[];
  return {
    vendor: (vendor.data ?? null) as VendorRow | null,
    dependencies: deps.map((d) => ({
      ...d,
      service: allServices.find((s) => s.id === d.service_id) ?? null,
    })),
    services: allServices,
    evidence: (evidence.data ?? []) as EvidenceRow[],
    resilience: (resilience.data ?? null) as ResilienceRow | null,
    findings: (findings.data ?? []) as FindingRow[],
    actions: (actions.data ?? []) as ActionRow[],
    exceptions: (exceptions.data ?? []) as ExceptionRow[],
    assessments: (assessments.data ?? []) as AssessmentRow[],
    triggers: (triggers.data ?? []) as import("@/lib/supabase/database.types").ReassessmentTriggerRow[],
    audit: (audit.data ?? []) as AuditEventRow[],
  };
}

/** Service catalogue with dependency counts and concentration indicators. */
export async function getServices() {
  const supabase = await createClient();
  const [services, dependencies, vendors] = await Promise.all([
    unwrapList(supabase.from("business_service").select("*").order("name")),
    unwrapList(supabase.from("vendor_service_dependency").select("*")),
    unwrapList(supabase.from("vendor").select("id, name")),
  ]);
  return services.map((service) => {
    const linked = dependencies.filter((d) => d.service_id === service.id);
    return {
      ...service,
      dependencies: linked.map((d) => ({
        ...d,
        vendorName: vendors.find((v) => v.id === d.vendor_id)?.name ?? "Unknown vendor",
      })),
      maxConcentration: linked.reduce((max, d) => Math.max(max, d.concentration_pct ?? 0), 0),
    };
  });
}

export async function getAssessments() {
  const supabase = await createClient();
  const [assessments, vendors] = await Promise.all([
    unwrapList(supabase.from("assessment").select("*").order("created_at", { ascending: false })),
    unwrapList(supabase.from("vendor").select("id, name")),
  ]);
  return assessments.map((a) => ({
    ...a,
    vendorName: vendors.find((v) => v.id === a.vendor_id)?.name ?? "Restricted vendor",
  }));
}

export async function getAssessment(id: string) {
  const supabase = await createClient();
  const assessmentResult = await supabase.from("assessment").select("*").eq("id", id).maybeSingle();
  if (assessmentResult.error) throw new Error(assessmentResult.error.message);
  if (!assessmentResult.data) return null;
  const assessmentRow = assessmentResult.data as AssessmentRow;

  const [vendor, questions, responses, evidence, links, scores, dependencies] = await Promise.all([
    supabase.from("vendor").select("*").eq("id", assessmentRow.vendor_id).maybeSingle(),
    supabase.from("question").select("*").order("sort_order"),
    supabase.from("response").select("*").eq("assessment_id", id),
    supabase.from("evidence").select("*"),
    supabase.from("response_evidence").select("*"),
    supabase.from("risk_score_record").select("*").eq("assessment_id", id),
    supabase.from("vendor_service_dependency").select("concentration_pct").eq("vendor_id", assessmentRow.vendor_id),
  ]);
  const firstError = [vendor, questions, responses, evidence, links, scores, dependencies].find((r) => r.error);
  if (firstError?.error) throw new Error(firstError.error.message);

  const questionRows = (questions.data ?? []) as QuestionRow[];
  const responseRows = (responses.data ?? []) as ResponseRow[];
  const evidenceRows = (evidence.data ?? []) as EvidenceRow[];
  const linkRows = (links.data ?? []) as ResponseEvidenceRow[];
  return {
    assessment: assessmentRow,
    maxConcentration: (dependencies.data ?? []).reduce(
      (max, dependency) => Math.max(max, Number(dependency.concentration_pct ?? 0)),
      0,
    ),
    questions: questionRows,
    responses: questionRows.map((question) => {
      const response = responseRows.find((r) => r.question_id === question.id);
      const linked = linkRows
        .filter((l) => l.response_id === response?.id)
        .map((l) => evidenceRows.find((e) => e.id === l.evidence_id))
        .filter((e): e is EvidenceRow => Boolean(e));
      return { question, response: response ?? null, evidence: linked };
    }),
    vendor: (vendor.data ?? null) as VendorRow | null,
    evidence: evidenceRows,
    scores: (scores.data ?? []) as RiskScoreRow[],
  };
}

export async function getActions() {
  const supabase = await createClient();
  const [actions, vendors] = await Promise.all([
    unwrapList(supabase.from("remediation_action").select("*").order("due_date")),
    unwrapList(supabase.from("vendor").select("id, name")),
  ]);
  return actions.map((a) => ({
    ...a,
    vendorName: vendors.find((v) => v.id === a.vendor_id)?.name ?? "Restricted vendor",
  }));
}

export async function getExceptions() {
  const supabase = await createClient();
  const [exceptions, vendors] = await Promise.all([
    unwrapList(supabase.from("risk_exception").select("*").order("expiry_date")),
    unwrapList(supabase.from("vendor").select("id, name")),
  ]);
  return exceptions.map((e) => ({
    ...e,
    vendorName: vendors.find((v) => v.id === e.vendor_id)?.name ?? "Restricted vendor",
  }));
}

export async function getReportSummary() {
  const supabase = await createClient();
  const [vendors, assessments, evidence, actions, exceptions, resilience] = await Promise.all([
    unwrapList(supabase.from("vendor").select("*")),
    unwrapList(supabase.from("assessment").select("*")),
    unwrapList(supabase.from("evidence").select("*")),
    unwrapList(supabase.from("remediation_action").select("*")),
    unwrapList(supabase.from("risk_exception").select("*")),
    unwrapList(supabase.from("resilience_record").select("*")),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  return {
    generatedAt: new Date().toISOString(),
    synthetic: true,
    vendorCount: vendors.length,
    assessments: assessments.length,
    overdueActions: actions.filter((a) => a.due_date && a.due_date < today && a.status !== "done").length,
    expiredEvidence: evidence.filter((e) => e.valid_until && e.valid_until < today).length,
    activeExceptions: exceptions.filter((e) => e.status === "active" && e.expiry_date >= today).length,
    resilienceGaps: resilience.filter((r) => r.readiness_status !== "ready").length,
    vendors: vendors.map((v) => ({
      ...v,
      latestAssessment:
        assessments
          .filter((a) => a.vendor_id === v.id)
          .sort((a, b) => b.version - a.version)[0] ?? null,
      resilience: resilience.find((r) => r.vendor_id === v.id) ?? null,
    })),
  };
}

export async function getAssessmentAudit(id: string): Promise<AuditEventRow[]> {
  const supabase = await createClient();
  return unwrapList(
    supabase
      .from("audit_event")
      .select("*")
      .eq("entity_type", "assessment")
      .eq("entity_id", id)
      .order("created_at", { ascending: false }),
  );
}

/** Used by write actions; keeps audit writes in one auditable place. */
export async function writeAudit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  actor: string | null,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, unknown>,
): Promise<void> {
  // The audit_event INSERT policy is staff-only. Vendor-representative writes
  // are still audited at the database level where appropriate, but the app
  // must not attempt an insert that RLS would reject and fail the user's save.
  if (actor) {
    const { data: profile } = await supabase
      .from("user_profile")
      .select("role")
      .eq("id", actor)
      .maybeSingle();
    if (profile?.role === "vendor_representative") return;
  }
  const { error } = await supabase.from("audit_event").insert({
    actor,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
  if (error) throw new Error(`Audit write failed: ${error.message}`);
}

export { unwrap, unwrapList };
