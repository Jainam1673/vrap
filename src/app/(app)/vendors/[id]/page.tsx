import Link from "next/link";
import type { ReactNode } from "react";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { calculateInherentRisk, assessResilience, calculateEvidenceConfidence } from "@/lib/domain/scoring";
import { getVendorContext, isConfigured } from "@/lib/data/queries";
import { ActionForm } from "@/components/action-form";
import { createEvidence, reviewEvidence } from "@/app/actions/evidence";
import { mapService, removeServiceMapping, saveResilience, scheduleReassessment, updateVendor } from "@/app/actions/vendors";
import { createAction, createFinding, decideException, proposeException, updateActionStatus } from "@/app/actions/followup";
import { issueAssessment, triggerReassessment } from "@/app/actions/assessments";
import { formatDate } from "@/lib/format";
import {
  DataTable,
  EmptyPanel,
  ErrorPanel,
  FinePrint,
  FormGrid,
  Grid,
  PageFrame,
  StatCard,
  StatusPill,
  Surface,
  TableBodyRows,
} from "@/components/system";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TableHead, TableHeader, TableRow, TableCell } from "@/components/ui/table";
import { FormCheckbox } from "@/components/form-checkbox";
import { RiskScorePanel } from "@/components/risk-score";

function Field({ label, htmlFor, children, full = false }: { label: string; htmlFor: string; children: ReactNode; full?: boolean }) {
  return (
    <div className={full ? "col-span-12" : "col-span-12 sm:col-span-6"}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
    </div>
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
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;

  let context;
  try {
    context = await getVendorContext(id);
  } catch (error) {
    return <ErrorPanel error={error} />;
  }
  if (!context.vendor) return <EmptyPanel>Vendor not found or not visible to your account.</EmptyPanel>;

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
    <PageFrame
      eyebrow="Vendor record"
      title={vendor.name}
      description={`${vendor.category ?? "Uncategorised"} — owner ${vendor.owner_name ?? "not recorded"}`}
      actions={<StatusPill status={vendor.lifecycle_status} />}
    >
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

        <TabsContent value="overview">
          <Grid>
            <Surface col={4}>
              <RiskScorePanel result={inherent} />
            </Surface>

            <Surface col={4} title="Evidence confidence" description="Completeness and freshness of metadata">
              <StatCard label="Confidence score" value={`${confidence.score} / 100`} hint={confidence.label} />
              <ul className="flex flex-col gap-1 text-sm">
                {confidence.reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
              <FinePrint>Confidence is not proof that a control is absent or present.</FinePrint>
            </Surface>

            <Surface col={4} title="Resilience readiness (separate view)" description="Plan, exercise and recovery objective">
              {resilience ? (
                <>
                  <StatCard label="Readiness status" value={resilience.status.replaceAll("_", " ")} />
                  <ul className="flex flex-col gap-1 text-sm">
                    {resilience.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                </>
              ) : <EmptyPanel>No resilience record yet.</EmptyPanel>}
              <FinePrint>A plan does not guarantee recovery.</FinePrint>
            </Surface>

            <Surface col={12} title="Record details" description="Ownership, classification and review horizon">
              <dl className="grid gap-3 sm:grid-cols-2 text-sm">
                <div><dt className="text-muted-foreground">Internal owner</dt><dd className="font-medium">{vendor.owner_name ?? "Not recorded"}</dd></div>
                <div><dt className="text-muted-foreground">Supplier contact</dt><dd className="font-medium">{vendor.contact ?? "Not recorded"}</dd></div>
                <div><dt className="text-muted-foreground">Location</dt><dd className="font-medium">{vendor.location ?? "Not recorded"}</dd></div>
                <div><dt className="text-muted-foreground">Lifecycle</dt><dd className="font-medium">{vendor.lifecycle_status.replaceAll("_", " ")}</dd></div>
                <div><dt className="text-muted-foreground">Next reassessment</dt><dd className="font-medium">{formatDate(vendor.next_reassessment_date)}</dd></div>
                <div><dt className="text-muted-foreground">Screening flags</dt><dd className="font-medium">Personal data: {vendor.personal_data ? "yes" : "no"} · AI use: {vendor.ai_use ? "yes" : "no"}</dd></div>
              </dl>
            </Surface>
          </Grid>
        </TabsContent>

        <TabsContent value="profile">
          {mayIntake ? (
            <Grid>
              <Surface col={12} title="Vendor profile" description="Edit classification, ownership and exposure inputs">
                <ActionForm action={updateVendor} submitLabel="Save vendor profile">
                  <Input type="hidden" name="id" value={vendor.id} />
                  <FormGrid>
                    <Field label="Vendor name" htmlFor="editName">
                      <Input id="editName" name="name" defaultValue={vendor.name} required />
                    </Field>
                    <Field label="Category" htmlFor="editCategory">
                      <Input id="editCategory" name="category" defaultValue={vendor.category ?? ""} />
                    </Field>
                    <Field label="Location" htmlFor="editLocation">
                      <Input id="editLocation" name="location" defaultValue={vendor.location ?? ""} />
                    </Field>
                    <Field label="Internal owner" htmlFor="editOwner">
                      <Input id="editOwner" name="ownerName" defaultValue={vendor.owner_name ?? ""} />
                    </Field>
                    <Field label="Supplier contact" htmlFor="editContact">
                      <Input id="editContact" name="contact" defaultValue={vendor.contact ?? ""} />
                    </Field>
                    {([
                      ["serviceCriticality", "Service criticality", vendor.service_criticality],
                      ["dataSensitivity", "Data sensitivity", vendor.data_sensitivity],
                      ["systemAccess", "System access", vendor.system_access],
                      ["geographicExposure", "Geographic exposure", vendor.geographic_exposure],
                    ] as const).map(([name, label, value]) => (
                      <Field key={name} label={`${label} (1–5)`} htmlFor={name}>
                        <Input id={name} name={name} type="number" min={1} max={5} defaultValue={value} />
                      </Field>
                    ))}
                    <Field label="Lifecycle status" htmlFor="editLifecycle">
                      <NativeSelect id="editLifecycle" name="lifecycleStatus" defaultValue={vendor.lifecycle_status}>
                        <NativeSelectOption value="active">Active</NativeSelectOption>
                        <NativeSelectOption value="under_review">Under review</NativeSelectOption>
                        <NativeSelectOption value="on_hold">On hold</NativeSelectOption>
                        <NativeSelectOption value="offboarded">Offboarded</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                    <div className="col-span-12 sm:col-span-6">
                      <FormCheckbox name="personalData" label="Processes personal data" defaultChecked={vendor.personal_data} />
                    </div>
                    <div className="col-span-12 sm:col-span-6">
                      <FormCheckbox name="aiUse" label="Uses AI in the supplied service" defaultChecked={vendor.ai_use} />
                    </div>
                    <Field label="Notes" htmlFor="editNotes" full>
                      <Textarea id="editNotes" name="notes" defaultValue={vendor.notes ?? ""} />
                    </Field>
                  </FormGrid>
                </ActionForm>
              </Surface>
            </Grid>
          ) : (
            <Grid>
              <Surface col={12}><EmptyPanel>Your role cannot edit vendor profiles.</EmptyPanel></Surface>
            </Grid>
          )}
        </TabsContent>

        <TabsContent value="dependencies">
          <Grid>
            <Surface col={6} title="Business-service dependencies" description="Concentration feeds the illustrative risk factor">
              {context.dependencies.length === 0 ? <EmptyPanel>No services mapped.</EmptyPanel> : (
                <DataTable>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Service</TableHead>
                      <TableHead scope="col">Criticality</TableHead>
                      <TableHead scope="col">Dependency</TableHead>
                      <TableHead scope="col">Concentration</TableHead>
                      <TableHead scope="col">Mapping</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBodyRows>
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
                  </TableBodyRows>
                </DataTable>
              )}
              {mayIntake ? (
                <ActionForm action={mapService} submitLabel="Map service">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <FormGrid>
                    <Field label="Business service" htmlFor="serviceId" full>
                      <NativeSelect id="serviceId" name="serviceId" required>
                        <NativeSelectOption value="">Select…</NativeSelectOption>
                        {context.services.map((service) => <NativeSelectOption key={service.id} value={service.id}>{service.name}</NativeSelectOption>)}
                      </NativeSelect>
                    </Field>
                    <Field label="Dependency type" htmlFor="dependencyType">
                      <NativeSelect id="dependencyType" name="dependencyType" defaultValue="partial">
                        <NativeSelectOption value="primary">Primary</NativeSelectOption>
                        <NativeSelectOption value="partial">Partial</NativeSelectOption>
                        <NativeSelectOption value="backup">Backup</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                    <Field label="Concentration % (optional)" htmlFor="concentrationPct">
                      <Input id="concentrationPct" name="concentrationPct" type="number" min={0} max={100} />
                    </Field>
                  </FormGrid>
                </ActionForm>
              ) : null}
            </Surface>

            <Surface col={6} title="Resilience record" description="Maintained separately from cyber residual risk">
              {mayIntake ? (
                <ActionForm action={saveResilience} submitLabel="Save resilience record">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <FormGrid>
                    <Field label="Continuity plan status" htmlFor="continuityPlanStatus" full>
                      <NativeSelect id="continuityPlanStatus" name="continuityPlanStatus" defaultValue={context.resilience?.continuity_plan_status ?? "none"}>
                        <NativeSelectOption value="none">No plan</NativeSelectOption>
                        <NativeSelectOption value="draft">Draft</NativeSelectOption>
                        <NativeSelectOption value="approved">Approved</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                    <Field label="Last exercise date" htmlFor="lastExerciseDate">
                      <Input id="lastExerciseDate" name="lastExerciseDate" type="date" defaultValue={context.resilience?.last_exercise_date ?? ""} />
                    </Field>
                    <Field label="Exercise outcome" htmlFor="lastExerciseOutcome">
                      <NativeSelect id="lastExerciseOutcome" name="lastExerciseOutcome" defaultValue={context.resilience?.last_exercise_outcome ?? ""}>
                        <NativeSelectOption value="">Not recorded</NativeSelectOption>
                        <NativeSelectOption value="passed">Passed</NativeSelectOption>
                        <NativeSelectOption value="partial">Partial</NativeSelectOption>
                        <NativeSelectOption value="failed">Failed</NativeSelectOption>
                        <NativeSelectOption value="not_tested">Not tested</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                    <Field label="RTO (hours)" htmlFor="rtoHours">
                      <Input id="rtoHours" name="rtoHours" type="number" min={0} defaultValue={context.resilience?.rto_hours ?? ""} />
                    </Field>
                    <Field label="Notes and gaps" htmlFor="resilienceNotes" full>
                      <Textarea id="resilienceNotes" name="notes" defaultValue={context.resilience?.notes ?? ""} />
                    </Field>
                  </FormGrid>
                </ActionForm>
              ) : <EmptyPanel>Your role cannot maintain resilience records.</EmptyPanel>}
            </Surface>
          </Grid>
        </TabsContent>

        <TabsContent value="evidence">
          <Grid>
            <Surface col={12} title="Evidence register" description="Metadata only — no file is uploaded or stored">
              <nav className="flex flex-wrap items-center gap-1 border-b pb-2" aria-label="Evidence filters">
                {evidenceTabs.map(([key, label]) => {
                  const active = evidenceFilter === key || (!evidenceFilter && key === "all");
                  return (
                    <Link
                      key={key}
                      href={`/vendors/${vendor.id}?evidence=${key}`}
                      aria-current={active ? "page" : undefined}
                      className={`rounded-md px-2 py-1 text-sm no-underline ${active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                    >
                      {label}
                    </Link>
                  );
                })}
              </nav>
              {filteredEvidence.length === 0 ? <EmptyPanel>No evidence matches this filter.</EmptyPanel> : (
                <DataTable>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Title</TableHead>
                      <TableHead scope="col">Reference</TableHead>
                      <TableHead scope="col">Valid until</TableHead>
                      <TableHead scope="col">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBodyRows>
                    {filteredEvidence.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>{e.title}</TableCell>
                        <TableCell>{e.filename_reference} <small>(reference only — no file stored)</small></TableCell>
                        <TableCell>{formatDate(e.valid_until)}{e.valid_until && e.valid_until < today ? " — expired" : ""}</TableCell>
                        <TableCell><StatusPill status={e.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBodyRows>
                </DataTable>
              )}
              <Grid>
                <Surface col={6}>
                  <ActionForm action={createEvidence} submitLabel="Add evidence metadata">
                    <Input type="hidden" name="vendorId" value={vendor.id} />
                    <FormGrid>
                      <Field label="Title" htmlFor="evidenceTitle">
                        <Input id="evidenceTitle" name="title" required />
                      </Field>
                      <Field label="Type" htmlFor="evidenceType">
                        <Input id="evidenceType" name="type" required placeholder="e.g. SOC 2 report" />
                      </Field>
                      <Field label="Filename / reference" htmlFor="filenameReference" full>
                        <Input id="filenameReference" name="filenameReference" required />
                      </Field>
                      <Field label="Owner" htmlFor="evidenceOwner">
                        <Input id="evidenceOwner" name="owner" />
                      </Field>
                      <Field label="Valid until" htmlFor="validUntil">
                        <Input id="validUntil" name="validUntil" type="date" />
                      </Field>
                    </FormGrid>
                  </ActionForm>
                </Surface>
                {mayReview ? (
                  <Surface col={6}>
                    <ActionForm action={reviewEvidence} submitLabel="Review evidence">
                      <Input type="hidden" name="vendorId" value={vendor.id} />
                      <FormGrid>
                        <Field label="Evidence item" htmlFor="evidenceId" full>
                          <NativeSelect id="evidenceId" name="evidenceId" required>
                            <NativeSelectOption value="">Select…</NativeSelectOption>
                            {context.evidence.map((e) => <NativeSelectOption key={e.id} value={e.id}>{e.title}</NativeSelectOption>)}
                          </NativeSelect>
                        </Field>
                        <Field label="Review status" htmlFor="evidenceStatus" full>
                          <NativeSelect id="evidenceStatus" name="status" defaultValue="verified">
                            <NativeSelectOption value="submitted">Submitted</NativeSelectOption>
                            <NativeSelectOption value="verified">Verified</NativeSelectOption>
                            <NativeSelectOption value="rejected">Rejected</NativeSelectOption>
                            <NativeSelectOption value="clarification">Clarification requested</NativeSelectOption>
                          </NativeSelect>
                        </Field>
                        <Field label="Reviewer rationale" htmlFor="reviewerNote" full>
                          <Textarea id="reviewerNote" name="reviewerNote" />
                        </Field>
                      </FormGrid>
                    </ActionForm>
                  </Surface>
                ) : null}
              </Grid>
            </Surface>
          </Grid>
        </TabsContent>

        <TabsContent value="assessments">
          <Grid>
            <Surface col={12} title="Assessments and history" description="Versions are immutable once submitted or decided">
              {context.assessments.length === 0 ? <EmptyPanel>No assessments issued.</EmptyPanel> : (
                <ul className="flex flex-col gap-2 text-sm">
                  {context.assessments.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                      <Link href={`/assessments/${a.id}`}>Version {a.version}</Link>
                      <StatusPill status={a.status} />
                      <span className="text-muted-foreground">due {formatDate(a.due_date)}{a.decision ? ` · decision: ${a.decision}` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Grid>
                <Surface col={4}>
                  <ActionForm action={scheduleReassessment} submitLabel="Set reassessment date">
                    <Input type="hidden" name="vendorId" value={vendor.id} />
                    <FormGrid>
                      <Field label="Next reassessment date" htmlFor="reassessmentDate" full>
                        <Input id="reassessmentDate" name="date" type="date" defaultValue={vendor.next_reassessment_date ?? ""} />
                      </Field>
                    </FormGrid>
                  </ActionForm>
                </Surface>
                {can(session.role, "assessment.issue") ? (
                  <>
                    <Surface col={4}>
                      <ActionForm action={issueAssessment} submitLabel="Issue assessment">
                        <Input type="hidden" name="vendorId" value={vendor.id} />
                        <FormGrid>
                          <Field label="Due date" htmlFor="issueDueDate" full>
                            <Input id="issueDueDate" name="dueDate" type="date" required />
                          </Field>
                        </FormGrid>
                      </ActionForm>
                    </Surface>
                    <Surface col={4}>
                      <ActionForm action={triggerReassessment} submitLabel="Trigger reassessment">
                        <Input type="hidden" name="vendorId" value={vendor.id} />
                        <FormGrid>
                          <Field label="Reason (incident, material change, evidence expiry)" htmlFor="triggerReason" full>
                            <Textarea id="triggerReason" name="reason" required minLength={5} />
                          </Field>
                          <Field label="Due date (optional)" htmlFor="triggerDueDate" full>
                            <Input id="triggerDueDate" name="dueDate" type="date" />
                          </Field>
                        </FormGrid>
                      </ActionForm>
                    </Surface>
                  </>
                ) : null}
              </Grid>
            </Surface>
          </Grid>
        </TabsContent>

        <TabsContent value="followup">
          <Grid>
            <Surface col={6} title="Findings" description="Severity-rated observations">
              {context.findings.length === 0 ? <EmptyPanel>No findings recorded.</EmptyPanel> : (
                <ul className="flex flex-col gap-2 text-sm">
                  {context.findings.map((f) => <li key={f.id}><StatusPill status={f.severity} /> {f.title} — {f.status}</li>)}
                </ul>
              )}
              {can(session.role, "finding.create") ? (
                <ActionForm action={createFinding} submitLabel="Add finding">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <FormGrid>
                    <Field label="Title" htmlFor="findingTitle" full>
                      <Input id="findingTitle" name="title" required minLength={3} />
                    </Field>
                    <Field label="Severity" htmlFor="findingSeverity" full>
                      <NativeSelect id="findingSeverity" name="severity" defaultValue="medium">
                        <NativeSelectOption value="low">Low</NativeSelectOption>
                        <NativeSelectOption value="medium">Medium</NativeSelectOption>
                        <NativeSelectOption value="high">High</NativeSelectOption>
                        <NativeSelectOption value="critical">Critical</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                    <Field label="Impact description" htmlFor="findingDescription" full>
                      <Textarea id="findingDescription" name="description" />
                    </Field>
                  </FormGrid>
                </ActionForm>
              ) : null}
            </Surface>

            <Surface col={6} title="Remediation actions" description="Owned, due-dated follow-up work">
              {context.actions.length === 0 ? <EmptyPanel>No actions recorded.</EmptyPanel> : (
                <DataTable>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Action</TableHead>
                      <TableHead scope="col">Owner</TableHead>
                      <TableHead scope="col">Due</TableHead>
                      <TableHead scope="col">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBodyRows>
                    {context.actions.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>{a.title}</TableCell>
                        <TableCell>{a.owner_name ?? "Unassigned"}</TableCell>
                        <TableCell>{formatDate(a.due_date)}{a.due_date && a.due_date < today && a.status !== "done" ? " — overdue" : ""}</TableCell>
                        <TableCell>
                          <StatusPill status={a.status} />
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
                  </TableBodyRows>
                </DataTable>
              )}
              {can(session.role, "finding.create") ? (
                <ActionForm action={createAction} submitLabel="Add action">
                  <Input type="hidden" name="vendorId" value={vendor.id} />
                  <FormGrid>
                    <Field label="Action" htmlFor="actionTitle" full>
                      <Input id="actionTitle" name="title" required />
                    </Field>
                    <Field label="Owner" htmlFor="actionOwner" full>
                      <Input id="actionOwner" name="ownerName" required />
                    </Field>
                    <Field label="Due date" htmlFor="actionDue" full>
                      <Input id="actionDue" name="dueDate" type="date" />
                    </Field>
                  </FormGrid>
                </ActionForm>
              ) : null}
            </Surface>
          </Grid>
        </TabsContent>

        <TabsContent value="exceptions">
          <Grid>
            <Surface col={12} title="Risk exceptions" description="Time-limited, human-decided exceptions">
              {context.exceptions.length === 0 ? <EmptyPanel>No exceptions proposed.</EmptyPanel> : (
                <ul className="flex flex-col gap-2 text-sm">
                  {context.exceptions.map((e) => (
                    <li key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{e.title}</span>
                      <StatusPill status={e.status} />
                      <span className="text-muted-foreground">expires {formatDate(e.expiry_date)}{e.expiry_date < today && e.status === "active" ? " — expired, review required" : ""}</span>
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
                  <FormGrid>
                    <Field label="Title" htmlFor="exceptionTitle" full>
                      <Input id="exceptionTitle" name="title" required />
                    </Field>
                    <Field label="Rationale" htmlFor="exceptionRationale" full>
                      <Textarea id="exceptionRationale" name="rationale" required />
                    </Field>
                    <Field label="Compensating controls" htmlFor="exceptionControls" full>
                      <Textarea id="exceptionControls" name="compensatingControls" />
                    </Field>
                    <Field label="Expiry date" htmlFor="exceptionExpiry" full>
                      <Input id="exceptionExpiry" name="expiryDate" type="date" required />
                    </Field>
                  </FormGrid>
                </ActionForm>
              ) : null}
            </Surface>
          </Grid>
        </TabsContent>

        <TabsContent value="activity">
          <Grid>
            <Surface col={12} title="Activity history" description="Recorded by real actions; never editable by ordinary users">
              {context.audit.length === 0 ? <EmptyPanel>No recorded activity.</EmptyPanel> : (
                <ul className="flex flex-col gap-2 text-sm">
                  {context.audit.map((event) => (
                    <li key={event.id} className="flex justify-between gap-4">
                      <span>{event.action.replaceAll(".", " ")}</span>
                      <span className="text-muted-foreground">{formatDate(event.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Surface>
          </Grid>
        </TabsContent>
      </Tabs>
    </PageFrame>
  );
}
