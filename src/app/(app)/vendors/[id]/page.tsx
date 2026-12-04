import Link from "next/link";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { calculateInherentRisk, assessResilience, calculateEvidenceConfidence } from "@/lib/domain/scoring";
import { getVendorContext, isConfigured } from "@/lib/data/queries";
import { ActionForm } from "@/components/action-form";
import { createEvidence, reviewEvidence } from "@/app/actions/evidence";
import { mapService, removeServiceMapping, saveResilience, scheduleReassessment, updateVendor } from "@/app/actions/vendors";
import { createAction, createFinding, decideException, proposeException, updateActionStatus } from "@/app/actions/followup";
import { issueAssessment, triggerReassessment } from "@/app/actions/assessments";
import { EmptyState, ErrorState, PageHeader, StatusBadge, TABLE_HEADERS, formatDate } from "@/components/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { FormCheckbox } from "@/components/form-checkbox";

function SectionCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-4">{children}</CardContent>
    </Card>
  );
}

export default async function VendorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ evidence?: string }>;
}) {
  const { id } = await params;
  const { evidence: evidenceFilter } = await searchParams;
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
    ...(maxConcentration > 0 ? { dependencyConcentration: Math.max(1, Math.ceil(maxConcentration / 20)) } : {}),
  });
  const confidence = calculateEvidenceConfidence(
    context.evidence.map((e) => ({ status: e.status, validUntil: e.valid_until, linked: true })),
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

  const filteredEvidence = context.evidence.filter((item) => {
    if (evidenceFilter === "expired") return Boolean(item.valid_until && item.valid_until < today);
    if (evidenceFilter === "current") return Boolean(item.valid_until && item.valid_until >= today && ["verified", "submitted"].includes(item.status));
    if (evidenceFilter === "attention") return !item.valid_until || item.valid_until < today || item.status === "rejected" || item.status === "clarification";
    return true;
  });
  const evidenceTabs = [["all", "All"], ["attention", "Needs attention"], ["expired", "Expired"], ["current", "Current"]] as const;

  const mayIntake = can(session.role, "vendor.update");
  const mayReview = can(session.role, "evidence.review");
  const mayDecide = can(session.role, "exception.decide");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={vendor.name}
        description={`${vendor.category ?? "Uncategorised"} — owner ${vendor.owner_name ?? "not recorded"}`}
        actions={<StatusBadge status={vendor.lifecycle_status} />}
      />

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
          <TabsTrigger value="assessments">Assessments</TabsTrigger>
          <TabsTrigger value="followup">Findings & actions</TabsTrigger>
          <TabsTrigger value="exceptions">Exceptions</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard title="Inherent exposure (illustrative)" description="Factor values, weights and contributions">
              <p className="text-2xl font-semibold">
                {inherent.score === null ? "Not calculable" : `${inherent.score} / 100`}{" "}
                {inherent.band ? <StatusBadge status={inherent.band.key} /> : null}
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {inherent.breakdown.map((item) => (
                  <li key={item.key}>{item.label}: {item.rating} × {item.weight}% = {item.contribution}</li>
                ))}
              </ul>
              {inherent.missing.length > 0 ? <p className="muted">Missing or invalid: {inherent.missing.join(", ")}. No zero-value substitution.</p> : null}
              <p className="muted">Version {inherent.calculationVersion}. Decision aid only — not an approval or certification.</p>
            </SectionCard>

            <SectionCard title="Evidence confidence" description="Completeness and freshness of metadata">
              <p className="text-2xl font-semibold">{confidence.score} / 100 <span className="text-sm font-normal">— {confidence.label}</span></p>
              <ul className="flex flex-col gap-1 text-sm">
                {confidence.reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
              <p className="muted">Confidence is not proof that a control is absent or present.</p>
            </SectionCard>

            <SectionCard title="Resilience readiness (separate view)" description="Plan, exercise and recovery objective">
              {resilience ? (
                <>
                  <p className="text-lg font-medium">{resilience.status.replaceAll("_", " ")}</p>
                  <ul className="flex flex-col gap-1 text-sm">
                    {resilience.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                </>
              ) : <EmptyState>No resilience record yet.</EmptyState>}
              <p className="muted">A plan does not guarantee recovery.</p>
            </SectionCard>
          </div>
          <SectionCard title="Record details" description="Ownership, classification and review horizon">
            <dl className="grid gap-3 sm:grid-cols-2 text-sm">
              <div><dt className="muted">Internal owner</dt><dd className="font-medium">{vendor.owner_name ?? "Not recorded"}</dd></div>
              <div><dt className="muted">Supplier contact</dt><dd className="font-medium">{vendor.contact ?? "Not recorded"}</dd></div>
              <div><dt className="muted">Location</dt><dd className="font-medium">{vendor.location ?? "Not recorded"}</dd></div>
              <div><dt className="muted">Lifecycle</dt><dd className="font-medium">{vendor.lifecycle_status.replaceAll("_", " ")}</dd></div>
              <div><dt className="muted">Next reassessment</dt><dd className="font-medium">{formatDate(vendor.next_reassessment_date)}</dd></div>
              <div><dt className="muted">Screening flags</dt><dd className="font-medium">Personal data: {vendor.personal_data ? "yes" : "no"} · AI use: {vendor.ai_use ? "yes" : "no"}</dd></div>
            </dl>
          </SectionCard>
        </TabsContent>

        <TabsContent value="profile" className="flex flex-col gap-4">
          {mayIntake ? (
            <SectionCard title="Vendor profile" description="Edit classification, ownership and exposure inputs">
              <ActionForm action={updateVendor} submitLabel="Save vendor profile">
                <Input type="hidden" name="id" value={vendor.id} />
                <label htmlFor="editName">Vendor name</label>
                <Input id="editName" name="name" defaultValue={vendor.name} required />
                <label htmlFor="editCategory">Category</label>
                <Input id="editCategory" name="category" defaultValue={vendor.category ?? ""} />
                <label htmlFor="editLocation">Location</label>
                <Input id="editLocation" name="location" defaultValue={vendor.location ?? ""} />
                <label htmlFor="editOwner">Internal owner</label>
                <Input id="editOwner" name="ownerName" defaultValue={vendor.owner_name ?? ""} />
                <label htmlFor="editContact">Supplier contact</label>
                <Input id="editContact" name="contact" defaultValue={vendor.contact ?? ""} />
                <div className="grid gap-3 sm:grid-cols-2">
                  {([
                    ["serviceCriticality", "Service criticality", vendor.service_criticality],
                    ["dataSensitivity", "Data sensitivity", vendor.data_sensitivity],
                    ["systemAccess", "System access", vendor.system_access],
                    ["geographicExposure", "Geographic exposure", vendor.geographic_exposure],
                  ] as const).map(([name, label, value]) => (
                    <div key={name}>
                      <label htmlFor={name}>{label} (1–5)</label>
                      <Input id={name} name={name} type="number" min={1} max={5} defaultValue={value} />
                    </div>
                  ))}
                </div>
                <label htmlFor="editLifecycle">Lifecycle status</label>
                <NativeSelect id="editLifecycle" name="lifecycleStatus" defaultValue={vendor.lifecycle_status}>
                  <NativeSelectOption value="active">Active</NativeSelectOption>
                  <NativeSelectOption value="under_review">Under review</NativeSelectOption>
                  <NativeSelectOption value="on_hold">On hold</NativeSelectOption>
                  <NativeSelectOption value="offboarded">Offboarded</NativeSelectOption>
                </NativeSelect>
                <FormCheckbox name="personalData" label="Processes personal data" defaultChecked={vendor.personal_data} />
                <FormCheckbox name="aiUse" label="Uses AI in the supplied service" defaultChecked={vendor.ai_use} />
                <label htmlFor="editNotes">Notes</label>
                <Textarea id="editNotes" name="notes" defaultValue={vendor.notes ?? ""} />
              </ActionForm>
            </SectionCard>
          ) : <EmptyState>Your role cannot edit vendor profiles.</EmptyState>}
        </TabsContent>

        <TabsContent value="dependencies" className="grid gap-4 lg:grid-cols-2">
          <SectionCard title="Business-service dependencies" description="Concentration feeds the illustrative risk factor">
            {context.dependencies.length === 0 ? <EmptyState>No services mapped.</EmptyState> : (
              <Table>
                <TABLE_HEADERS labels={["Service", "Criticality", "Dependency", "Concentration", "Mapping"]} />
                <TableBody>
                  {context.dependencies.map((d) => (
                    <TableRow key={`${d.vendor_id}-${d.service_id}`}>
                      <TableCell>{d.service?.name ?? "Unknown"}</TableCell>
                      <TableCell>{d.service?.criticality ?? "—"}</TableCell>
                      <TableCell>{d.dependency_type}</TableCell>
                      <TableCell>{d.concentration_pct === null ? "Not known" : `${d.concentration_pct}%`}</TableCell>
                      <TableCell>
                        {mayIntake ? (
                          <ActionForm action={removeServiceMapping} submitLabel="Remove mapping" confirm="Remove this dependency mapping?">
                            <Input type="hidden" name="vendorId" value={d.vendor_id} />
                            <Input type="hidden" name="serviceId" value={d.service_id} />
                          </ActionForm>
                        ) : "Read only"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {mayIntake ? (
              <ActionForm action={mapService} submitLabel="Map service">
                <Input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="serviceId">Business service</label>
                <NativeSelect id="serviceId" name="serviceId" required>
                  <NativeSelectOption value="">Select…</NativeSelectOption>
                  {context.services.map((service) => <NativeSelectOption key={service.id} value={service.id}>{service.name}</NativeSelectOption>)}
                </NativeSelect>
                <label htmlFor="dependencyType">Dependency type</label>
                <NativeSelect id="dependencyType" name="dependencyType" defaultValue="partial">
                  <NativeSelectOption value="primary">Primary</NativeSelectOption>
                  <NativeSelectOption value="partial">Partial</NativeSelectOption>
                  <NativeSelectOption value="backup">Backup</NativeSelectOption>
                </NativeSelect>
                <label htmlFor="concentrationPct">Concentration % (optional)</label>
                <Input id="concentrationPct" name="concentrationPct" type="number" min={0} max={100} />
              </ActionForm>
            ) : null}
          </SectionCard>

          <SectionCard title="Resilience record" description="Maintained separately from cyber residual risk">
            {mayIntake ? (
              <ActionForm action={saveResilience} submitLabel="Save resilience record">
                <Input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="continuityPlanStatus">Continuity plan status</label>
                <NativeSelect id="continuityPlanStatus" name="continuityPlanStatus" defaultValue={context.resilience?.continuity_plan_status ?? "none"}>
                  <NativeSelectOption value="none">No plan</NativeSelectOption>
                  <NativeSelectOption value="draft">Draft</NativeSelectOption>
                  <NativeSelectOption value="approved">Approved</NativeSelectOption>
                </NativeSelect>
                <label htmlFor="lastExerciseDate">Last exercise date</label>
                <Input id="lastExerciseDate" name="lastExerciseDate" type="date" defaultValue={context.resilience?.last_exercise_date ?? ""} />
                <label htmlFor="lastExerciseOutcome">Exercise outcome</label>
                <NativeSelect id="lastExerciseOutcome" name="lastExerciseOutcome" defaultValue={context.resilience?.last_exercise_outcome ?? ""}>
                  <NativeSelectOption value="">Not recorded</NativeSelectOption>
                  <NativeSelectOption value="passed">Passed</NativeSelectOption>
                  <NativeSelectOption value="partial">Partial</NativeSelectOption>
                  <NativeSelectOption value="failed">Failed</NativeSelectOption>
                  <NativeSelectOption value="not_tested">Not tested</NativeSelectOption>
                </NativeSelect>
                <label htmlFor="rtoHours">RTO (hours)</label>
                <Input id="rtoHours" name="rtoHours" type="number" min={0} defaultValue={context.resilience?.rto_hours ?? ""} />
                <label htmlFor="resilienceNotes">Notes and gaps</label>
                <Textarea id="resilienceNotes" name="notes" defaultValue={context.resilience?.notes ?? ""} />
              </ActionForm>
            ) : <EmptyState>Your role cannot maintain resilience records.</EmptyState>}
          </SectionCard>
        </TabsContent>

        <TabsContent value="evidence">
          <SectionCard title="Evidence register" description="Metadata only — no file is uploaded or stored">
            <nav className="tabs" aria-label="Evidence filters">
              {evidenceTabs.map(([key, label]) => (
                <Link key={key} href={`/vendors/${vendor.id}?evidence=${key}`} aria-current={evidenceFilter === key || (!evidenceFilter && key === "all") ? "page" : undefined}>
                  {label}
                </Link>
              ))}
            </nav>
            {filteredEvidence.length === 0 ? <EmptyState>No evidence matches this filter.</EmptyState> : (
              <Table>
                <TABLE_HEADERS labels={["Title", "Reference", "Valid until", "Status"]} />
                <TableBody>
                  {filteredEvidence.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{e.title}</TableCell>
                      <TableCell>{e.filename_reference} <small>(reference only — no file stored)</small></TableCell>
                      <TableCell>{formatDate(e.valid_until)}{e.valid_until && e.valid_until < today ? " — expired" : ""}</TableCell>
                      <TableCell><StatusBadge status={e.status} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <ActionForm action={createEvidence} submitLabel="Add evidence metadata">
                <Input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="evidenceTitle">Title</label>
                <Input id="evidenceTitle" name="title" required />
                <label htmlFor="evidenceType">Type</label>
                <Input id="evidenceType" name="type" required placeholder="e.g. SOC 2 report" />
                <label htmlFor="filenameReference">Filename / reference</label>
                <Input id="filenameReference" name="filenameReference" required />
                <label htmlFor="evidenceOwner">Owner</label>
                <Input id="evidenceOwner" name="owner" />
                <label htmlFor="validUntil">Valid until</label>
                <Input id="validUntil" name="validUntil" type="date" />
              </ActionForm>
              {mayReview ? (
                <ActionForm action={reviewEvidence} submitLabel="Review evidence">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <label htmlFor="evidenceId">Evidence item</label>
                  <NativeSelect id="evidenceId" name="evidenceId" required>
                    <NativeSelectOption value="">Select…</NativeSelectOption>
                    {context.evidence.map((e) => <NativeSelectOption key={e.id} value={e.id}>{e.title}</NativeSelectOption>)}
                  </NativeSelect>
                  <label htmlFor="evidenceStatus">Review status</label>
                  <NativeSelect id="evidenceStatus" name="status" defaultValue="verified">
                    <NativeSelectOption value="submitted">Submitted</NativeSelectOption>
                    <NativeSelectOption value="verified">Verified</NativeSelectOption>
                    <NativeSelectOption value="rejected">Rejected</NativeSelectOption>
                    <NativeSelectOption value="clarification">Clarification requested</NativeSelectOption>
                  </NativeSelect>
                  <label htmlFor="reviewerNote">Reviewer rationale</label>
                  <Textarea id="reviewerNote" name="reviewerNote" />
                </ActionForm>
              ) : null}
            </div>
          </SectionCard>
        </TabsContent>

        <TabsContent value="assessments">
          <SectionCard title="Assessments and history" description="Versions are immutable once submitted or decided">
            {context.assessments.length === 0 ? <EmptyState>No assessments issued.</EmptyState> : (
              <ul className="flex flex-col gap-2 text-sm">
                {context.assessments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/assessments/${a.id}`}>Version {a.version}</Link>
                    <StatusBadge status={a.status} />
                    <span className="muted">due {formatDate(a.due_date)}{a.decision ? ` · decision: ${a.decision}` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-4 lg:grid-cols-3">
              <ActionForm action={scheduleReassessment} submitLabel="Set reassessment date">
                <Input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="reassessmentDate">Next reassessment date</label>
                <Input id="reassessmentDate" name="date" type="date" defaultValue={vendor.next_reassessment_date ?? ""} />
              </ActionForm>
              {can(session.role, "assessment.issue") ? (
                <>
                  <ActionForm action={issueAssessment} submitLabel="Issue assessment">
                    <Input type="hidden" name="vendorId" value={vendor.id} />
                    <label htmlFor="issueDueDate">Due date</label>
                    <Input id="issueDueDate" name="dueDate" type="date" required />
                  </ActionForm>
                  <ActionForm action={triggerReassessment} submitLabel="Trigger reassessment">
                    <Input type="hidden" name="vendorId" value={vendor.id} />
                    <label htmlFor="triggerReason">Reason (incident, material change, evidence expiry)</label>
                    <Textarea id="triggerReason" name="reason" required minLength={5} />
                    <label htmlFor="triggerDueDate">Due date (optional)</label>
                    <Input id="triggerDueDate" name="dueDate" type="date" />
                  </ActionForm>
                </>
              ) : null}
            </div>
          </SectionCard>
        </TabsContent>

        <TabsContent value="followup">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Findings" description="Severity-rated observations">
              {context.findings.length === 0 ? <EmptyState>No findings recorded.</EmptyState> : (
                <ul className="flex flex-col gap-2 text-sm">
                  {context.findings.map((f) => <li key={f.id}><StatusBadge status={f.severity} /> {f.title} — {f.status}</li>)}
                </ul>
              )}
              {can(session.role, "finding.create") ? (
                <ActionForm action={createFinding} submitLabel="Add finding">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <label htmlFor="findingTitle">Title</label>
                  <Input id="findingTitle" name="title" required minLength={3} />
                  <label htmlFor="findingSeverity">Severity</label>
                  <NativeSelect id="findingSeverity" name="severity" defaultValue="medium">
                    <NativeSelectOption value="low">Low</NativeSelectOption><NativeSelectOption value="medium">Medium</NativeSelectOption>
                    <NativeSelectOption value="high">High</NativeSelectOption><NativeSelectOption value="critical">Critical</NativeSelectOption>
                  </NativeSelect>
                  <label htmlFor="findingDescription">Impact description</label>
                  <Textarea id="findingDescription" name="description" />
                </ActionForm>
              ) : null}
            </SectionCard>

            <SectionCard title="Remediation actions" description="Owned, due-dated follow-up work">
              {context.actions.length === 0 ? <EmptyState>No actions recorded.</EmptyState> : (
                <Table>
                  <TABLE_HEADERS labels={["Action", "Owner", "Due", "Status"]} />
                  <TableBody>
                    {context.actions.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>{a.title}</TableCell>
                        <TableCell>{a.owner_name ?? "Unassigned"}</TableCell>
                        <TableCell>{formatDate(a.due_date)}{a.due_date && a.due_date < today && a.status !== "done" ? " — overdue" : ""}</TableCell>
                        <TableCell>
                          <StatusBadge status={a.status} />
                          {session.role === "vendor_representative" ? (
                            <ActionForm action={updateActionStatus} submitLabel="Update">
                              <Input type="hidden" name="actionId" value={a.id} />
                              <Input type="hidden" name="vendorId" value={vendor.id} />
                              <NativeSelect name="status" defaultValue={a.status}>
                                <NativeSelectOption value="open">Open</NativeSelectOption>
                                <NativeSelectOption value="in_progress">In progress</NativeSelectOption>
                                <NativeSelectOption value="done">Done</NativeSelectOption>
                              </NativeSelect>
                            </ActionForm>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {can(session.role, "finding.create") ? (
                <ActionForm action={createAction} submitLabel="Add action">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <label htmlFor="actionTitle">Action</label>
                  <Input id="actionTitle" name="title" required />
                  <label htmlFor="actionOwner">Owner</label>
                  <Input id="actionOwner" name="ownerName" required />
                  <label htmlFor="actionDue">Due date</label>
                  <Input id="actionDue" name="dueDate" type="date" />
                </ActionForm>
              ) : null}
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="exceptions">
          <SectionCard title="Risk exceptions" description="Time-limited, human-decided exceptions">
            {context.exceptions.length === 0 ? <EmptyState>No exceptions proposed.</EmptyState> : (
              <ul className="flex flex-col gap-2 text-sm">
                {context.exceptions.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{e.title}</span>
                    <StatusBadge status={e.status} />
                    <span className="muted">expires {formatDate(e.expiry_date)}{e.expiry_date < today && e.status === "active" ? " — expired, review required" : ""}</span>
                    {mayDecide && e.status === "proposed" ? (
                      <ActionForm action={decideException} submitLabel="Decide">
                        <Input type="hidden" name="exceptionId" value={e.id} />
                        <Input type="hidden" name="vendorId" value={vendor.id} />
                        <NativeSelect name="outcome" defaultValue="active">
                          <NativeSelectOption value="active">Activate (time-limited)</NativeSelectOption>
                          <NativeSelectOption value="retired">Retire</NativeSelectOption>
                        </NativeSelect>
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {can(session.role, "exception.propose") ? (
              <ActionForm action={proposeException} submitLabel="Propose exception">
                <Input type="hidden" name="vendorId" value={vendor.id} />
                <label htmlFor="exceptionTitle">Title</label>
                <Input id="exceptionTitle" name="title" required />
                <label htmlFor="exceptionRationale">Rationale</label>
                <Textarea id="exceptionRationale" name="rationale" required />
                <label htmlFor="exceptionControls">Compensating controls</label>
                <Textarea id="exceptionControls" name="compensatingControls" />
                <label htmlFor="exceptionExpiry">Expiry date</label>
                <Input id="exceptionExpiry" name="expiryDate" type="date" required />
              </ActionForm>
            ) : null}
          </SectionCard>
        </TabsContent>

        <TabsContent value="activity">
          <SectionCard title="Activity history" description="Recorded by real actions; never editable by ordinary users">
            {context.audit.length === 0 ? <EmptyState>No recorded activity.</EmptyState> : (
              <ul className="flex flex-col gap-2 text-sm">
                {context.audit.map((event) => (
                  <li key={event.id} className="flex justify-between gap-4">
                    <span>{event.action.replaceAll(".", " ")}</span>
                    <span className="muted">{formatDate(event.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
