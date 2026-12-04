import Link from "next/link";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { calculateInherentRisk, assessResilience, calculateEvidenceConfidence } from "@/lib/domain/scoring";
import { getVendorContext, isConfigured } from "@/lib/data/queries";
import { ActionForm } from "@/components/action-form";
import { createEvidence, reviewEvidence } from "@/app/actions/evidence";
import { mapService, saveResilience, scheduleReassessment } from "@/app/actions/vendors";
import { createAction, createFinding, decideException, proposeException, updateActionStatus } from "@/app/actions/followup";
import { issueAssessment, triggerReassessment } from "@/app/actions/assessments";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, TABLE_HEADERS, formatDate } from "@/components/ui";

export default async function VendorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;

  let context;
  try {
    context = await getVendorContext(id);
  } catch (error) {
    return <ErrorState error={error} />;
  }
  if (!context.vendor) return <EmptyState>Vendor not found or not visible to your account.</EmptyState>;

  const vendor = context.vendor;
  const today = new Date().toISOString().slice(0, 10);
  const maxConcentration = context.dependencies.reduce((max, d) => Math.max(max, d.concentration_pct ?? 0), 0);
  const inherent = calculateInherentRisk({
    serviceCriticality: vendor.service_criticality,
    dataSensitivity: vendor.data_sensitivity,
    systemAccess: vendor.system_access,
    geographicExposure: vendor.geographic_exposure,
    // 0–100 concentration mapped onto the illustrative 1–5 scale; omitted
    // entirely when no service dependency exists.
    ...(maxConcentration > 0 ? { dependencyConcentration: Math.max(1, Math.ceil(maxConcentration / 20)) } : {}),
  });
  const confidence = calculateEvidenceConfidence(
    context.evidence.map((e) => ({
      status: e.status,
      validUntil: e.valid_until,
      linked: true,
    })),
  );
  const resilience = context.resilience
    ? assessResilience({
        continuityPlanStatus: context.resilience.continuity_plan_status,
        lastExerciseDate: context.resilience.last_exercise_date,
        lastExerciseOutcome:
          context.resilience.last_exercise_outcome === "passed"
            ? "pass"
            : context.resilience.last_exercise_outcome === "failed"
              ? "fail"
              : null,
        rtoHours: context.resilience.rto_hours,
      })
    : null;

  const mayIntake = can(session.role, "vendor.update");
  const mayReview = can(session.role, "evidence.review");
  const mayDecide = can(session.role, "exception.decide");

  return (
    <>
      <PageHeader
        title={vendor.name}
        description={`${vendor.category ?? "Uncategorised"} — owner ${vendor.owner_name ?? "not recorded"}`}
        actions={<StatusBadge status={vendor.lifecycle_status} />}
      />

      <div className="grid grid-3" style={{ marginBottom: "1rem" }}>
        <Panel title="Inherent exposure (illustrative)">
          <p><strong>{inherent.score === null ? "Not calculable" : `${inherent.score} / 100`}</strong>{" "}
            {inherent.band ? <StatusBadge status={inherent.band.key} /> : null}</p>
          <ul>
            {inherent.breakdown.map((item) => (
              <li key={item.key}>{item.label}: {item.rating} × {item.weight}% = {item.contribution}</li>
            ))}
          </ul>
          {inherent.missing.length > 0 ? <p className="muted">Missing or invalid: {inherent.missing.join(", ")}. No zero-value substitution.</p> : null}
          <small>Version {inherent.calculationVersion}. Decision aid only — not an approval or certification.</small>
        </Panel>

        <Panel title="Evidence confidence">
          <p><strong>{confidence.score} / 100</strong> — {confidence.label}</p>
          <ul>{confidence.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          <small>Confidence is not proof that a control is absent or present.</small>
        </Panel>

        <Panel title="Resilience readiness (separate view)">
          {resilience ? (
            <>
              <p><strong>{resilience.status.replaceAll("_", " ")}</strong></p>
              <ul>{resilience.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
            </>
          ) : <EmptyState>No resilience record yet.</EmptyState>}
          <small>A plan does not guarantee recovery.</small>
        </Panel>
      </div>

      <div className="grid grid-2">
        <Panel title="Business-service dependencies">
          {context.dependencies.length === 0 ? <EmptyState>No services mapped.</EmptyState> : (
            <table>
              <TABLE_HEADERS labels={["Service", "Criticality", "Dependency", "Concentration"]} />
              <tbody>
                {context.dependencies.map((d) => (
                  <tr key={`${d.vendor_id}-${d.service_id}`}>
                    <td>{d.service?.name ?? "Unknown"}</td>
                    <td>{d.service?.criticality ?? "—"}</td>
                    <td>{d.dependency_type}</td>
                    <td>{d.concentration_pct === null ? "Not known" : `${d.concentration_pct}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {mayIntake ? (
            <ActionForm action={mapService} submitLabel="Map service">
              <input type="hidden" name="vendorId" value={vendor.id} />
              <label htmlFor="serviceId">Business service</label>
              <select id="serviceId" name="serviceId" required>
                <option value="">Select…</option>
                {context.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
              </select>
              <label htmlFor="dependencyType">Dependency type</label>
              <select id="dependencyType" name="dependencyType" defaultValue="partial">
                <option value="primary">Primary</option>
                <option value="partial">Partial</option>
                <option value="backup">Backup</option>
              </select>
              <label htmlFor="concentrationPct">Concentration % (optional)</label>
              <input id="concentrationPct" name="concentrationPct" type="number" min={0} max={100} />
            </ActionForm>
          ) : null}
        </Panel>

        <Panel title="Resilience record">
          {mayIntake ? (
            <ActionForm action={saveResilience} submitLabel="Save resilience record">
              <input type="hidden" name="vendorId" value={vendor.id} />
              <label htmlFor="continuityPlanStatus">Continuity plan status</label>
              <select id="continuityPlanStatus" name="continuityPlanStatus" defaultValue={context.resilience?.continuity_plan_status ?? "none"}>
                <option value="none">No plan</option>
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
              </select>
              <label htmlFor="lastExerciseDate">Last exercise date</label>
              <input id="lastExerciseDate" name="lastExerciseDate" type="date" defaultValue={context.resilience?.last_exercise_date ?? ""} />
              <label htmlFor="lastExerciseOutcome">Exercise outcome</label>
              <select id="lastExerciseOutcome" name="lastExerciseOutcome" defaultValue={context.resilience?.last_exercise_outcome ?? ""}>
                <option value="">Not recorded</option>
                <option value="passed">Passed</option>
                <option value="partial">Partial</option>
                <option value="failed">Failed</option>
                <option value="not_tested">Not tested</option>
              </select>
              <label htmlFor="rtoHours">RTO (hours)</label>
              <input id="rtoHours" name="rtoHours" type="number" min={0} defaultValue={context.resilience?.rto_hours ?? ""} />
              <label htmlFor="resilienceNotes">Notes and gaps</label>
              <textarea id="resilienceNotes" name="notes" defaultValue={context.resilience?.notes ?? ""} />
            </ActionForm>
          ) : <EmptyState>Your role cannot maintain resilience records.</EmptyState>}
        </Panel>

        <Panel title="Evidence register (metadata only)">
          {context.evidence.length === 0 ? <EmptyState>No evidence metadata recorded.</EmptyState> : (
            <table>
              <TABLE_HEADERS labels={["Title", "Reference", "Valid until", "Status"]} />
              <tbody>
                {context.evidence.map((e) => (
                  <tr key={e.id}>
                    <td>{e.title}</td>
                    <td>{e.filename_reference} <small>(reference only — no file stored)</small></td>
                    <td>{formatDate(e.valid_until)}{e.valid_until && e.valid_until < today ? " — expired" : ""}</td>
                    <td><StatusBadge status={e.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <ActionForm action={createEvidence} submitLabel="Add evidence metadata">
            <input type="hidden" name="vendorId" value={vendor.id} />
            <label htmlFor="evidenceTitle">Title</label>
            <input id="evidenceTitle" name="title" required />
            <label htmlFor="evidenceType">Type</label>
            <input id="evidenceType" name="type" required placeholder="e.g. SOC 2 report" />
            <label htmlFor="filenameReference">Filename / reference</label>
            <input id="filenameReference" name="filenameReference" required />
            <label htmlFor="evidenceOwner">Owner</label>
            <input id="evidenceOwner" name="owner" />
            <label htmlFor="validUntil">Valid until</label>
            <input id="validUntil" name="validUntil" type="date" />
          </ActionForm>
          {mayReview ? (
            <ActionForm action={reviewEvidence} submitLabel="Review evidence">
              <input type="hidden" name="vendorId" value={vendor.id} />
              <label htmlFor="evidenceId">Evidence item</label>
              <select id="evidenceId" name="evidenceId" required>
                <option value="">Select…</option>
                {context.evidence.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
              </select>
              <label htmlFor="evidenceStatus">Review status</label>
              <select id="evidenceStatus" name="status" defaultValue="verified">
                <option value="submitted">Submitted</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
                <option value="clarification">Clarification requested</option>
              </select>
              <label htmlFor="reviewerNote">Reviewer rationale</label>
              <textarea id="reviewerNote" name="reviewerNote" />
            </ActionForm>
          ) : null}
        </Panel>

        <Panel title="Assessments and history">
          {context.assessments.length === 0 ? <EmptyState>No assessments issued.</EmptyState> : (
            <ul>
              {context.assessments.map((a) => (
                <li key={a.id}>
                  <Link href={`/assessments/${a.id}`}>Version {a.version}</Link> — <StatusBadge status={a.status} /> —
                  {" "}due {formatDate(a.due_date)}
                  {a.decision ? ` — decision: ${a.decision}` : ""}
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={scheduleReassessment} submitLabel="Set reassessment date">
            <input type="hidden" name="vendorId" value={vendor.id} />
            <label htmlFor="reassessmentDate">Next reassessment date</label>
            <input id="reassessmentDate" name="date" type="date" defaultValue={vendor.next_reassessment_date ?? ""} />
          </ActionForm>
          {can(session.role, "assessment.issue") ? (
            <>
              <ActionForm action={issueAssessment} submitLabel="Issue assessment">
                <input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="issueDueDate">Due date</label>
                <input id="issueDueDate" name="dueDate" type="date" required />
              </ActionForm>
              <ActionForm action={triggerReassessment} submitLabel="Trigger reassessment">
                <input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="triggerReason">Material change, incident or evidence expiry reason</label>
                <textarea id="triggerReason" name="reason" required minLength={5} />
                <label htmlFor="triggerDueDate">Due date (optional)</label>
                <input id="triggerDueDate" name="dueDate" type="date" />
              </ActionForm>
            </>
          ) : null}
        </Panel>

        <Panel title="Findings and actions">
          {context.findings.length === 0 ? <EmptyState>No findings recorded.</EmptyState> : (
            <ul>{context.findings.map((f) => <li key={f.id}><StatusBadge status={f.severity} /> {f.title} — {f.status}</li>)}</ul>
          )}
          <table>
            <TABLE_HEADERS labels={["Action", "Owner", "Due", "Status"]} />
            <tbody>
              {context.actions.map((a) => (
                <tr key={a.id}>
                  <td>{a.title}</td>
                  <td>{a.owner_name ?? "Unassigned"}</td>
                  <td>{formatDate(a.due_date)}{a.due_date && a.due_date < today && a.status !== "done" ? " — overdue" : ""}</td>
                  <td>
                    <StatusBadge status={a.status} />
                    {session.role === "vendor_representative" ? (
                      <ActionForm action={updateActionStatus} submitLabel="Update">
                        <input type="hidden" name="actionId" value={a.id} />
                        <input type="hidden" name="vendorId" value={vendor.id} />
                        <select name="status" defaultValue={a.status}>
                          <option value="open">Open</option>
                          <option value="in_progress">In progress</option>
                          <option value="done">Done</option>
                        </select>
                      </ActionForm>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {can(session.role, "finding.create") ? (
            <>
              <ActionForm action={createFinding} submitLabel="Add finding">
                <input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="findingTitle">Title</label>
                <input id="findingTitle" name="title" required minLength={3} />
                <label htmlFor="findingSeverity">Severity</label>
                <select id="findingSeverity" name="severity" defaultValue="medium">
                  <option value="low">Low</option><option value="medium">Medium</option>
                  <option value="high">High</option><option value="critical">Critical</option>
                </select>
                <label htmlFor="findingDescription">Impact description</label>
                <textarea id="findingDescription" name="description" />
              </ActionForm>
              <ActionForm action={createAction} submitLabel="Add action">
                <input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="actionTitle">Action</label>
                <input id="actionTitle" name="title" required />
                <label htmlFor="actionOwner">Owner</label>
                <input id="actionOwner" name="ownerName" required />
                <label htmlFor="actionDue">Due date</label>
                <input id="actionDue" name="dueDate" type="date" />
              </ActionForm>
            </>
          ) : null}
        </Panel>

        <Panel title="Risk exceptions">
          {context.exceptions.length === 0 ? <EmptyState>No exceptions proposed.</EmptyState> : (
            <ul>
              {context.exceptions.map((e) => (
                <li key={e.id}>
                  <strong>{e.title}</strong> — <StatusBadge status={e.status} /> — expires {formatDate(e.expiry_date)}
                  {e.expiry_date < today && e.status === "active" ? " — expired, review required" : ""}
                  {mayDecide && e.status === "proposed" ? (
                    <ActionForm action={decideException} submitLabel="Decide">
                      <input type="hidden" name="exceptionId" value={e.id} />
                      <input type="hidden" name="vendorId" value={vendor.id} />
                      <select name="outcome" defaultValue="active">
                        <option value="active">Activate (time-limited)</option>
                        <option value="retired">Retire</option>
                      </select>
                    </ActionForm>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {can(session.role, "exception.propose") ? (
            <ActionForm action={proposeException} submitLabel="Propose exception">
              <input type="hidden" name="vendorId" value={vendor.id} />
              <label htmlFor="exceptionTitle">Title</label>
              <input id="exceptionTitle" name="title" required />
              <label htmlFor="exceptionRationale">Rationale</label>
              <textarea id="exceptionRationale" name="rationale" required />
              <label htmlFor="exceptionControls">Compensating controls</label>
              <textarea id="exceptionControls" name="compensatingControls" />
              <label htmlFor="exceptionExpiry">Expiry date</label>
              <input id="exceptionExpiry" name="expiryDate" type="date" required />
            </ActionForm>
          ) : null}
        </Panel>

        <Panel title="Activity history">
          {context.audit.length === 0 ? <EmptyState>No recorded activity.</EmptyState> : (
            <ul>
              {context.audit.map((event) => (
                <li key={event.id}>{event.action} — {formatDate(event.created_at)}</li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
