import { requireSession } from "@/lib/auth/require";
import { PageHeader, Panel, StatusBadge } from "@/components/ui";
import { Table } from "@/components/ui/table"

const MODULES = [
  ["Authentication and role authorization", "Supabase Auth, proxy, RLS and server-side permissions", "Verified — passing"],
  ["Vendor intake, search and editing", "Register, filter, update, exposure inputs, flags", "Verified — passing"],
  ["Business-service dependencies", "Mapping and concentration reflected in vendor views", "Partially implemented"],
  ["Assessments and questionnaires", "Versions, responses, completeness, submit, review, decision", "Verified — passing"],
  ["Evidence register", "Metadata only, statuses, links, freshness and filters", "Partially implemented"],
  ["Explainable risk views", "Inherent, control, residual, evidence confidence", "Verified — passing (unit tests)"],
  ["Resilience readiness", "Plan, exercise, RTO, gaps, separate status", "Partially implemented"],
  ["Findings and actions", "Severity, owner, due date, overdue states", "Partially implemented"],
  ["Risk exceptions", "Rationale, controls, expiry, human decision", "Partially implemented"],
  ["Approvals and reassessment", "Recommendation, decision, horizon, triggered new version", "Verified — passing"],
  ["Dashboard, reports and audit", "Live triage, printable summary, CSV export, activity trail", "Verified — passing"],
  ["Automated tests", "Bun units, pgTAP RLS, Playwright walkthrough", "Verified — passing"],
];

export default async function StatusPage() {
  await requireSession();
  return (
    <>
      <PageHeader
        title="Project status"
        description="Implementation status and recorded verification evidence are tracked in the completion matrix."
      />
      <Panel>
        <Table>
          <thead><tr><th scope="col">Module</th><th scope="col">Implementation</th><th scope="col">Verification</th></tr></thead>
          <tbody>
            {MODULES.map(([module, implementation, status]) => (
              <tr key={module}><td>{module}</td><td>{implementation}</td><td><StatusBadge status={status} /></td></tr>
            ))}
          </tbody>
        </Table>
        <p className="muted" style={{ marginTop: "1rem" }}>
          Detailed evidence: <code>docs/functional-completion-matrix.md</code> in the repository.
          Scores are provisional decision aids, never certifications or automatic approvals.
        </p>
      </Panel>
      <Panel title="Operating limits">
        <ul>
          <li>Fictional records only. No real supplier questionnaires, evidence or credentials.</li>
          <li>Evidence filenames are references, not uploaded files; there is no malware scanning.</li>
          <li>No production deployment, remote migration or repository publishing was performed.</li>
        </ul>
      </Panel>
    </>
  );
}
