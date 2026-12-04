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

export default async function AssessmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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
          <table>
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
                        <input type="hidden" name="assessmentId" value={assessment.id} />
                        <input type="hidden" name="questionId" value={question.id} />
                        <select name="answer" defaultValue={response?.answer ?? ""} aria-label={`Answer for ${question.prompt}`}>
                          <option value="">Select…</option>
                          <option value="yes">Yes</option><option value="partial">Partial</option>
                          <option value="no">No</option><option value="na">N/A</option>
                        </select>
                        <textarea name="comment" defaultValue={response?.comment ?? ""} aria-label={`Comment for ${question.prompt}`} />
                      </ActionForm>
                    ) : null}
                  </td>
                  <td>
                    {linked.length === 0 ? "No linked evidence" : linked.map((e) => <div key={e.id}>{e.title} — <StatusBadge status={e.status} /></div>)}
                    {editable && evidence.length > 0 ? (
                      <ActionForm action={linkEvidence} submitLabel="Link evidence">
                        <input type="hidden" name="assessmentId" value={assessment.id} />
                        <input type="hidden" name="responseId" value={response?.id ?? ""} />
                        <select name="evidenceId" aria-label="Evidence to link">
                          <option value="">Select…</option>
                          {evidence.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                        </select>
                      </ActionForm>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {editable && assessment.status === "draft" ? (
          <ActionForm action={submit} submitLabel="Submit responses for review" confirm="Submit this assessment for review?">
            <input type="hidden" name="assessmentId" value={assessment.id} />
          </ActionForm>
        ) : null}
      </Panel>

      <div className="grid grid-2" style={{ marginTop: "1rem" }}>
        <Panel title="Reviewer recommendation">
          {assessment.reviewer_rationale ? <p>{assessment.reviewer_rationale}</p> : <EmptyState>No recommendation recorded.</EmptyState>}
          {assessment.recommendation ? <p>Recommendation: <StatusBadge status={assessment.recommendation} /></p> : null}
          {mayRecommend ? (
            <ActionForm action={saveRecommendation} submitLabel="Record recommendation">
              <input type="hidden" name="assessmentId" value={assessment.id} />
              <label htmlFor="recommendation">Recommendation</label>
              <select id="recommendation" name="recommendation" defaultValue="approve">
                <option value="approve">Approve</option><option value="conditional">Conditional</option>
                <option value="on_hold">On hold</option><option value="reject">Reject</option>
              </select>
              <label htmlFor="reviewerRationale">Rationale, evidence support and gaps</label>
              <textarea id="reviewerRationale" name="rationale" minLength={10} required defaultValue={assessment.reviewer_rationale ?? ""} />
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
              <input type="hidden" name="assessmentId" value={assessment.id} />
              <label htmlFor="decision">Decision</label>
              <select id="decision" name="decision" defaultValue="conditional">
                <option value="approved">Approved</option><option value="conditional">Conditionally approved</option>
                <option value="on_hold">On hold</option><option value="rejected">Rejected</option>
              </select>
              <label htmlFor="decisionRationale">Decision rationale</label>
              <textarea id="decisionRationale" name="rationale" minLength={10} required />
              <label htmlFor="horizon">Reassessment horizon in days</label>
              <input id="horizon" name="reassessmentHorizonDays" type="number" min={1} />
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
