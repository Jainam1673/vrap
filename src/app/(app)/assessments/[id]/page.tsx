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
import { formatDate } from "@/lib/format";
import {
  DataTable,
  EmptyPanel,
  ErrorPanel,
  FinePrint,
  Grid,
  PageFrame,
  StatusPill,
  Surface,
  TableBodyRows,
} from "@/components/system";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RiskScorePanel } from "@/components/risk-score";
import { Alert, AlertDescription } from "@/components/ui/alert"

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
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;

  let detail, audit;
  try {
    [detail, audit] = await Promise.all([getAssessment(id), getAssessmentAudit(id)]);
  } catch (error) {
    return <ErrorPanel error={error} />;
  }
  if (!detail) return <EmptyPanel>Assessment not found or not visible to your account.</EmptyPanel>;

  const { assessment, questions, responses, evidence, scores } = detail;
  const vendorName = detail.vendor?.name ?? "Restricted vendor";
  const answers = responses
    .filter((r) => r.response?.answer)
    .map((r) => ({ weight: r.question.weight, answer: r.response!.answer as "yes" | "partial" | "no" | "na" }));
  const control = calculateControlEffectiveness(answers);
  const maxConcentration = detail.maxConcentration;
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
    <PageFrame
      eyebrow="Assessment record"
      title={`${vendorName} — version ${assessment.version}`}
      description={`Due ${formatDate(assessment.due_date)} · status ${assessment.status.replaceAll("_", " ")}`}
      actions={<StatusPill status={assessment.status} />}
    >
      {submitted === "1" ? (
        <Alert role="status" className="mb-4">
          <AlertDescription>Assessment submitted for review. Responses are now locked for this version.</AlertDescription>
        </Alert>
      ) : null}
      {decided === "1" ? (
        <Alert role="status" className="mb-4">
          <AlertDescription>Human decision recorded with its rationale, actor and reassessment horizon.</AlertDescription>
        </Alert>
      ) : null}

      <Grid>
        <Surface col={4}>
          <RiskScorePanel result={inherent} />
        </Surface>
        <Surface col={4} title="Control effectiveness / residual view" description="Decision aids derived from recorded answers.">
          <p>Controls: <strong>{control.score === null ? "Not calculable" : `${control.score} / 100`}</strong></p>
          <p>
            Residual (decision aid): <strong>{residual.score === null ? "Not calculable" : `${residual.score} / 100`}</strong>{" "}
            {residual.band ? <StatusPill status={residual.band.key} /> : null}
          </p>
          <FinePrint>{control.detail} {residual.detail}</FinePrint>
          <FinePrint>Never an approval or a compliance claim.</FinePrint>
        </Surface>
        <Surface col={4} title="Evidence confidence" description="Completeness and freshness of linked metadata.">
          <p><strong>{confidence.score} / 100</strong> — {confidence.label}</p>
          <ul>{confidence.reasons.slice(0, 6).map((r) => <li key={r}>{r}</li>)}</ul>
          <FinePrint>Confidence reflects evidence presence and freshness, not control performance.</FinePrint>
        </Surface>
      </Grid>

      <Surface col={12} title="Questionnaire responses" description="Weighted questions, recorded answers and linked evidence.">
        {questions.length === 0 ? (
          <EmptyPanel>No questions are configured for this template.</EmptyPanel>
        ) : (
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Domain / question</TableHead>
                <TableHead scope="col">Weight</TableHead>
                <TableHead scope="col">Answer</TableHead>
                <TableHead scope="col">Comment & evidence</TableHead>
              </TableRow>
            </TableHeader>
            <TableBodyRows>
              {responses.map(({ question, response, evidence: linked }) => (
                <TableRow key={question.id}>
                  <TableCell>
                    <strong>{question.domain}</strong><br />{question.prompt}
                  </TableCell>
                  <TableCell>{Math.round(Number(question.weight) * 100)}% (relative)</TableCell>
                  <TableCell>
                    {response?.answer ? <StatusPill status={response.answer} /> : "Not answered"}
                    {editable ? (
                      <ActionForm action={updateResponse} submitLabel="Save answer">
                        <Input type="hidden" name="assessmentId" value={assessment.id} />
                        <Input type="hidden" name="questionId" value={question.id} />
                        <NativeSelect name="answer" defaultValue={response?.answer ?? ""} aria-label={`Answer for ${question.prompt}`}>
                          <NativeSelectOption value="">Select…</NativeSelectOption>
                          <NativeSelectOption value="yes">Yes</NativeSelectOption>
                          <NativeSelectOption value="partial">Partial</NativeSelectOption>
                          <NativeSelectOption value="no">No</NativeSelectOption>
                          <NativeSelectOption value="na">N/A</NativeSelectOption>
                        </NativeSelect>
                        <Textarea name="comment" defaultValue={response?.comment ?? ""} aria-label={`Comment for ${question.prompt}`} />
                      </ActionForm>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {linked.length === 0
                      ? "No linked evidence"
                      : linked.map((e) => <div key={e.id}>{e.title} — <StatusPill status={e.status} /></div>)}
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
                  </TableCell>
                </TableRow>
              ))}
            </TableBodyRows>
          </DataTable>
        )}
        {editable && assessment.status === "draft" ? (
          <ActionForm action={submit} submitLabel="Submit responses for review" confirm="Submit this assessment for review?">
            <Input type="hidden" name="assessmentId" value={assessment.id} />
          </ActionForm>
        ) : null}
        <FinePrint>Answers are locked once submitted; a reassessment preserves this version.</FinePrint>
      </Surface>

      <Grid>
        <Surface col={6} title="Reviewer recommendation" description="Human rationale and evidence support.">
          {assessment.reviewer_rationale ? <p>{assessment.reviewer_rationale}</p> : <EmptyPanel>No recommendation recorded.</EmptyPanel>}
          {assessment.recommendation ? <p>Recommendation: <StatusPill status={assessment.recommendation} /></p> : null}
          {mayRecommend ? (
            <ActionForm action={saveRecommendation} submitLabel="Record recommendation">
              <Input type="hidden" name="assessmentId" value={assessment.id} />
              <label htmlFor="recommendation">Recommendation</label>
              <NativeSelect id="recommendation" name="recommendation" defaultValue="approve">
                <NativeSelectOption value="approve">Approve</NativeSelectOption>
                <NativeSelectOption value="conditional">Conditional</NativeSelectOption>
                <NativeSelectOption value="on_hold">On hold</NativeSelectOption>
                <NativeSelectOption value="reject">Reject</NativeSelectOption>
              </NativeSelect>
              <label htmlFor="reviewerRationale">Rationale, evidence support and gaps</label>
              <Textarea id="reviewerRationale" name="rationale" minLength={10} required defaultValue={assessment.reviewer_rationale ?? ""} />
            </ActionForm>
          ) : null}
        </Surface>

        <Surface col={6} title="Approver decision" description="Only an authorized approver can decide an in-review case.">
          {assessment.decision ? (
            <>
              <p>Decision: <StatusPill status={assessment.decision} /></p>
              <p>{assessment.decision_rationale}</p>
              <FinePrint>Recorded {formatDate(assessment.decision_at)}. Review horizon: {assessment.reassessment_horizon_days ?? "not set"} days.</FinePrint>
            </>
          ) : <EmptyPanel>No human decision recorded. A score cannot decide a case.</EmptyPanel>}
          {mayDecide ? (
            <ActionForm action={recordDecision} submitLabel="Record decision" confirm="Record this human decision?">
              <Input type="hidden" name="assessmentId" value={assessment.id} />
              <label htmlFor="decision">Decision</label>
              <NativeSelect id="decision" name="decision" defaultValue="conditional">
                <NativeSelectOption value="approved">Approved</NativeSelectOption>
                <NativeSelectOption value="conditional">Conditionally approved</NativeSelectOption>
                <NativeSelectOption value="on_hold">On hold</NativeSelectOption>
                <NativeSelectOption value="rejected">Rejected</NativeSelectOption>
              </NativeSelect>
              <label htmlFor="decisionRationale">Decision rationale</label>
              <Textarea id="decisionRationale" name="rationale" minLength={10} required />
              <label htmlFor="horizon">Reassessment horizon in days</label>
              <Input id="horizon" name="reassessmentHorizonDays" type="number" min={1} />
            </ActionForm>
          ) : null}
        </Surface>

        <Surface col={6} title="Assessment audit trail" description="Append-only record of material events.">
          {audit.length === 0 ? (
            <EmptyPanel>No recorded events.</EmptyPanel>
          ) : (
            <ul>{audit.map((e) => <li key={e.id}>{e.action} — {formatDate(e.created_at)}</li>)}</ul>
          )}
        </Surface>

        <Surface col={6} title="Recorded score versions" description="Persisted calculation output for traceability.">
          {scores.length === 0 ? (
            <EmptyPanel>No persisted score record yet.</EmptyPanel>
          ) : (
            <ul>{scores.map((s) => (
              <li key={s.id}>{s.calculation_version}: {s.inherent_score ?? "n/a"} ({s.inherent_band ?? "no band"}) — {formatDate(s.created_at)}</li>
            ))}</ul>
          )}
          <FinePrint>Scores support review; they never approve, reject or certify a supplier.</FinePrint>
        </Surface>
      </Grid>
    </PageFrame>
  );
}
