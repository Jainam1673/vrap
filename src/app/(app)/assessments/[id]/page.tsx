import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import {
  calculateInherentRisk,
  calculateControlEffectiveness,
  calculateResidualRisk,
  calculateEvidenceConfidence,
} from "@/lib/domain/scoring";
import { getAssessment, getAssessmentAudit, isConfigured } from "@/lib/data/queries";
import { ActionForm } from "@/components/action-form";
import { linkEvidence } from "@/app/actions/evidence";
import { recordDecision, saveRecommendation, submitAssessment as submit, updateResponse } from "@/app/actions/assessments";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, formatDate } from "@/components/ui";
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table } from "@/components/ui/table"

export default async function AssessmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string; decided?: string }>;
}) {
  const { id } = await params;
  const { submitted, decided } = await searchParams;
  const session = await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;

  let detail, audit;
  try {
    [detail, audit] = await Promise.all([getAssessment(id), getAssessmentAudit(id)]);
  } catch (error) {
    return <ErrorState error={error} />;
  }
  if (!detail) return <EmptyState>Assessment not found or not visible to your account.</EmptyState>;

  const { assessment, questions, responses, evidence, scores } = detail;
  const vendorName = detail.vendor?.name ?? "Restricted vendor";
  const answers = responses
    .filter((r) => r.response?.answer)
    .map((r) => ({ weight: r.question.weight, answer: r.response!.answer as "yes" | "partial" | "no" | "na" }));
  const control = calculateControlEffectiveness(answers);
  const maxConcentration = 0; // concentration is derived on the vendor page; not stored on the assessment
  const inherent = calculateInherentRisk({
    serviceCriticality: detail.vendor?.service_criticality,
    dataSensitivity: detail.vendor?.data_sensitivity,
    systemAccess: detail.vendor?.system_access,
    geographicExposure: detail.vendor?.geographic_exposure,
    ...(maxConcentration > 0 ? { dependencyConcentration: maxConcentration } : {}),
  });
  const residual = calculateResidualRisk(inherent.score, control.score);
  const confidence = calculateEvidenceConfidence(
    evidence.map((e) => ({ status: e.status, validUntil: e.valid_until, linked: responses.some((r) => r.evidence.some((x) => x.id === e.id)) })),
  );

  const editable = can(session.role, "response.update") && ["draft", "vendor_complete"].includes(assessment.status);
  const mayRecommend = can(session.role, "recommendation.submit") && ["vendor_complete", "in_review"].includes(assessment.status);
  const mayDecide = can(session.role, "decision.record") && assessment.status === "in_review";

  return (
    <>
      <PageHeader
        title={`${vendorName} — version ${assessment.version}`}
        description={`Due ${formatDate(assessment.due_date)} · status ${assessment.status.replaceAll("_", " ")}`}
        actions={<StatusBadge status={assessment.status} />}
      />

      {submitted === "1" ? (
        <div className="notice" role="status" style={{ marginBottom: "1rem" }}>
          Assessment submitted for review. Responses are now locked for this version.
        </div>
      ) : null}
      {decided === "1" ? (
        <div className="notice" role="status" style={{ marginBottom: "1rem" }}>
          Human decision recorded with its rationale, actor and reassessment horizon.
        </div>
      ) : null}

      <div className="grid grid-3" style={{ marginBottom: "1rem" }}>
        <Panel title="Inherent risk">
          <strong>{inherent.score === null ? "Not calculable" : `${inherent.score} / 100`}</strong>{" "}
          {inherent.band ? <StatusBadge status={inherent.band.key} /> : null}
          <ul>{inherent.breakdown.map((i) => <li key={i.key}>{i.label}: {i.rating} × {i.weight}% = {i.contribution}</li>)}</ul>
          {inherent.missing.length ? <p className="muted">Missing/invalid: {inherent.missing.join(", ")}</p> : null}
        </Panel>
        <Panel title="Control effectiveness / residual view">
          <p>Controls: <strong>{control.score === null ? "Not calculable" : `${control.score} / 100`}</strong></p>
          <p>Residual (decision aid): <strong>{residual.score === null ? "Not calculable" : `${residual.score} / 100`}</strong>{" "}
            {residual.band ? <StatusBadge status={residual.band.key} /> : null}</p>
          <p className="muted">{control.detail} {residual.detail}</p>
          <small>Never an approval or a compliance claim.</small>
        </Panel>
        <Panel title="Evidence confidence">
          <strong>{confidence.score} / 100</strong> — {confidence.label}
          <ul>{confidence.reasons.slice(0, 6).map((r) => <li key={r}>{r}</li>)}</ul>
        </Panel>
      </div>

      <Panel title="Questionnaire responses">
        {questions.length === 0 ? <EmptyState>No questions are configured for this template.</EmptyState> : (
          <Table>
            <thead><tr><th scope="col">Domain / question</th><th scope="col">Weight</th><th scope="col">Answer</th><th scope="col">Comment & evidence</th></tr></thead>
            <tbody>
              {responses.map(({ question, response, evidence: linked }) => (
                <tr key={question.id}>
                  <td><strong>{question.domain}</strong><br />{question.prompt}</td>
                  <td>{Math.round(Number(question.weight) * 100)}% (relative)</td>
                  <td>
                    {response?.answer ? <StatusBadge status={response.answer} /> : "Not answered"}
                    {editable ? (
                      <ActionForm action={updateResponse} submitLabel="Save answer">
                        <Input type="hidden" name="assessmentId" value={assessment.id} />
                        <Input type="hidden" name="questionId" value={question.id} />
                        <NativeSelect name="answer" defaultValue={response?.answer ?? ""} aria-label={`Answer for ${question.prompt}`}>
                          <NativeSelectOption value="">Select…</NativeSelectOption>
                          <NativeSelectOption value="yes">Yes</NativeSelectOption><NativeSelectOption value="partial">Partial</NativeSelectOption>
                          <NativeSelectOption value="no">No</NativeSelectOption><NativeSelectOption value="na">N/A</NativeSelectOption>
                        </NativeSelect>
                        <Textarea name="comment" defaultValue={response?.comment ?? ""} aria-label={`Comment for ${question.prompt}`} />
                      </ActionForm>
                    ) : null}
                  </td>
                  <td>
                    {linked.length === 0 ? "No linked evidence" : linked.map((e) => <div key={e.id}>{e.title} — <StatusBadge status={e.status} /></div>)}
                    {editable && evidence.length > 0 ? (
                      <ActionForm action={linkEvidence} submitLabel="Link evidence">
                        <Input type="hidden" name="assessmentId" value={assessment.id} />
                        <Input type="hidden" name="responseId" value={response?.id ?? ""} />
                        <NativeSelect name="evidenceId" aria-label="Evidence to link">
                          <NativeSelectOption value="">Select…</NativeSelectOption>
                          {evidence.map((e) => <NativeSelectOption key={e.id} value={e.id}>{e.title}</NativeSelectOption>)}
                        </NativeSelect>
                      </ActionForm>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {editable && assessment.status === "draft" ? (
          <ActionForm action={submit} submitLabel="Submit responses for review" confirm="Submit this assessment for review?">
            <Input type="hidden" name="assessmentId" value={assessment.id} />
          </ActionForm>
        ) : null}
      </Panel>

      <div className="grid grid-2" style={{ marginTop: "1rem" }}>
        <Panel title="Reviewer recommendation">
          {assessment.reviewer_rationale ? <p>{assessment.reviewer_rationale}</p> : <EmptyState>No recommendation recorded.</EmptyState>}
          {assessment.recommendation ? <p>Recommendation: <StatusBadge status={assessment.recommendation} /></p> : null}
          {mayRecommend ? (
            <ActionForm action={saveRecommendation} submitLabel="Record recommendation">
              <Input type="hidden" name="assessmentId" value={assessment.id} />
              <label htmlFor="recommendation">Recommendation</label>
              <NativeSelect id="recommendation" name="recommendation" defaultValue="approve">
                <NativeSelectOption value="approve">Approve</NativeSelectOption><NativeSelectOption value="conditional">Conditional</NativeSelectOption>
                <NativeSelectOption value="on_hold">On hold</NativeSelectOption><NativeSelectOption value="reject">Reject</NativeSelectOption>
              </NativeSelect>
              <label htmlFor="reviewerRationale">Rationale, evidence support and gaps</label>
              <Textarea id="reviewerRationale" name="rationale" minLength={10} required defaultValue={assessment.reviewer_rationale ?? ""} />
            </ActionForm>
          ) : null}
        </Panel>

        <Panel title="Approver decision">
          {assessment.decision ? (
            <>
              <p>Decision: <StatusBadge status={assessment.decision} /></p>
              <p>{assessment.decision_rationale}</p>
              <p className="muted">Recorded {formatDate(assessment.decision_at)}. Review horizon: {assessment.reassessment_horizon_days ?? "not set"} days.</p>
            </>
          ) : <EmptyState>No human decision recorded. A score cannot decide a case.</EmptyState>}
          {mayDecide ? (
            <ActionForm action={recordDecision} submitLabel="Record decision" confirm="Record this human decision?">
              <Input type="hidden" name="assessmentId" value={assessment.id} />
              <label htmlFor="decision">Decision</label>
              <NativeSelect id="decision" name="decision" defaultValue="conditional">
                <NativeSelectOption value="approved">Approved</NativeSelectOption><NativeSelectOption value="conditional">Conditionally approved</NativeSelectOption>
                <NativeSelectOption value="on_hold">On hold</NativeSelectOption><NativeSelectOption value="rejected">Rejected</NativeSelectOption>
              </NativeSelect>
              <label htmlFor="decisionRationale">Decision rationale</label>
              <Textarea id="decisionRationale" name="rationale" minLength={10} required />
              <label htmlFor="horizon">Reassessment horizon in days</label>
              <Input id="horizon" name="reassessmentHorizonDays" type="number" min={1} />
            </ActionForm>
          ) : null}
        </Panel>

        <Panel title="Assessment audit trail">
          {audit.length === 0 ? <EmptyState>No recorded events.</EmptyState> : (
            <ul>{audit.map((e) => <li key={e.id}>{e.action} — {formatDate(e.created_at)}</li>)}</ul>
          )}
        </Panel>

        <Panel title="Recorded score versions">
          {scores.length === 0 ? <EmptyState>No persisted score record yet.</EmptyState> : (
            <ul>{scores.map((s) => (
              <li key={s.id}>{s.calculation_version}: {s.inherent_score ?? "n/a"} ({s.inherent_band ?? "no band"}) — {formatDate(s.created_at)}</li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </>
  );
}
