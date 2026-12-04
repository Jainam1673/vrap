/**
 * Minimal explicit database types. These mirror the committed SQL migrations
 * under supabase/migrations and are maintained by hand until `supabase gen
 * types` can be run against the correct development project. No secrets or
 * sensitive data are stored here.
 */

export type Role = "administrator" | "reviewer" | "approver" | "vendor_representative";
export type Answer = "yes" | "partial" | "no" | "na";
export type EvidenceStatus = "submitted" | "verified" | "rejected" | "clarification";

export type UserProfileRow = {
  id: string;
  role: Role;
  display_name: string;
  active: boolean;
};

export type VendorRow = {
  id: string;
  name: string;
  category: string | null;
  location: string | null;
  owner_name: string | null;
  contact: string | null;
  notes: string | null;
  personal_data: boolean;
  ai_use: boolean;
  service_criticality: number;
  data_sensitivity: number;
  system_access: number;
  geographic_exposure: number;
  lifecycle_status: string;
  next_reassessment_date: string | null;
  created_at: string;
  updated_at: string;
};

export type BusinessServiceRow = {
  id: string;
  name: string;
  criticality: number;
  description: string | null;
  owner_name: string | null;
};

export type DependencyRow = {
  vendor_id: string;
  service_id: string;
  dependency_type: "primary" | "partial" | "backup";
  concentration_pct: number | null;
};

export type QuestionRow = {
  id: string;
  template_id: string;
  domain: string;
  prompt: string;
  weight: number;
  sort_order: number;
};

export type AssessmentRow = {
  id: string;
  vendor_id: string;
  template_id: string;
  version: number;
  status: "draft" | "vendor_complete" | "in_review" | "decision";
  due_date: string | null;
  submitted_at: string | null;
  reviewer_rationale: string | null;
  recommendation: string | null;
  recommendation_by: string | null;
  decision: string | null;
  decision_rationale: string | null;
  decision_by: string | null;
  decision_at: string | null;
  reassessment_horizon_days: number | null;
  created_at: string;
  updated_at: string;
};

export type ResponseRow = {
  id: string;
  assessment_id: string;
  question_id: string;
  answer: Answer | null;
  comment: string | null;
  updated_by: string | null;
  updated_at: string;
};

export type EvidenceRow = {
  id: string;
  vendor_id: string;
  title: string;
  type: string;
  filename_reference: string;
  owner: string | null;
  valid_until: string | null;
  status: EvidenceStatus;
  reviewer_note: string | null;
  created_by: string | null;
  created_at: string;
};

export type ResponseEvidenceRow = {
  response_id: string;
  evidence_id: string;
};

export type RiskScoreRow = {
  id: string;
  assessment_id: string;
  calculation_version: string;
  inherent_score: number | null;
  inherent_band: string | null;
  breakdown: unknown;
  created_at: string;
};

export type ResilienceRow = {
  vendor_id: string;
  continuity_plan_status: "none" | "draft" | "approved";
  last_exercise_date: string | null;
  last_exercise_outcome: "passed" | "partial" | "failed" | "not_tested" | null;
  rto_hours: number | null;
  notes: string | null;
  readiness_status: string;
  readiness_reasons: unknown;
  updated_at: string;
};

export type FindingRow = {
  id: string;
  vendor_id: string;
  title: string;
  severity: "low" | "medium" | "high" | "critical";
  description: string | null;
  status: "open" | "in_progress" | "closed";
  created_by: string | null;
  created_at: string;
};

export type ActionRow = {
  id: string;
  finding_id: string | null;
  vendor_id: string;
  title: string;
  owner_user_id: string | null;
  owner_name: string | null;
  due_date: string | null;
  status: "open" | "in_progress" | "done";
  created_at: string;
};

export type ExceptionRow = {
  id: string;
  vendor_id: string;
  title: string;
  rationale: string;
  compensating_controls: string | null;
  expiry_date: string;
  status: "proposed" | "active" | "retired";
  proposed_by: string | null;
  decided_by: string | null;
  decided_at: string | null;
};

export type AuditEventRow = {
  id: number;
  actor: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: unknown;
  created_at: string;
};

export type QuestionnaireTemplateRow = {
  id: string;
  version: string;
  title: string;
  active: boolean;
};

export type ReassessmentTriggerRow = {
  id: string;
  vendor_id: string;
  assessment_id: string | null;
  reason: string;
  triggered_by: string | null;
  created_at: string;
};

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Relationships extends Relationship[] = [], Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

export type Database = {
  public: {
    Tables: {
      user_profile: Table<UserProfileRow>;
      vendor: Table<VendorRow>;
      business_service: Table<BusinessServiceRow>;
      vendor_service_dependency: Table<DependencyRow>;
      questionnaire_template: Table<QuestionnaireTemplateRow>;
      question: Table<QuestionRow>;
      assessment: Table<
        AssessmentRow,
        [
          {
            foreignKeyName: "assessment_vendor_id_fkey";
            columns: ["vendor_id"];
            isOneToOne: false;
            referencedRelation: "vendor";
            referencedColumns: ["id"];
          },
        ]
      >;
      response: Table<ResponseRow>;
      evidence: Table<EvidenceRow>;
      response_evidence: Table<ResponseEvidenceRow>;
      risk_score_record: Table<RiskScoreRow>;
      resilience_record: Table<ResilienceRow>;
      finding: Table<FindingRow>;
      remediation_action: Table<
        ActionRow,
        [
          {
            foreignKeyName: "remediation_action_vendor_id_fkey";
            columns: ["vendor_id"];
            isOneToOne: false;
            referencedRelation: "vendor";
            referencedColumns: ["id"];
          },
        ]
      >;
      risk_exception: Table<ExceptionRow>;
      reassessment_trigger: Table<ReassessmentTriggerRow>;
      audit_event: Table<AuditEventRow>;
      user_vendor_assignment: Table<{ user_id: string; vendor_id: string }>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
