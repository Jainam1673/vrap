import { requireSession } from "@/lib/auth/require";
import { PageHeader, Panel } from "@/components/ui";

const MODULES = [
  ["Authentication and role-aware access", "Supabase Auth with server-side permission checks and RLS", "Configured in code; requires a live dev project to verify"],
  ["Vendor inventory and intake", "Register, ownership, exposure inputs, screening flags", "Implemented; workflow verification pending"],
  ["Business-service dependencies", "Vendor-to-service mapping, dependency type, concentration", "Implemented"],
  ["Assessments and questionnaires", "Versioned templates, due dates, responses, review status", "Implemented; append-only reassessment"],
  ["Evidence register", "Metadata only — reference, owner, validity, review status", "No upload or secure storage by design"],
  ["Explainable risk views", "Inherent, control, residual, evidence confidence", "Illustrative v1 formula — pending validation"],
  ["Resilience readiness", "Plan, exercise, RTO, gaps, separate status", "Implemented separately from cyber risk"],
  ["Findings and actions", "Severity, owner, due date, overdue states", "Implemented"],
  ["Risk exceptions", "Rationale, controls, expiry, human decision", "Implemented"],
  ["Approvals and reassessment", "Recommendation, decision, horizon, triggered new version", "Implemented"],
  ["Dashboard and reports", "Triage queue, portfolio summary, printable view", "Role-scoped"],
  ["Automated tests", "Bun unit tests for domain; pgTAP RLS tests committed", "Unit tests run locally; DB tests need a live dev project"],
];

export default async function StatusPage() {
  await requireSession();
  return (
    <>
      <PageHeader title="Project status" description="Module status notes, not evidence of completed evaluation." />
      <Panel>
        <table>
          <thead><tr><th scope="col">Module</th><th scope="col">Implementation</th><th scope="col">Verification status</th></tr></thead>
          <tbody>
            {MODULES.map(([module, implementation, status]) => (
              <tr key={module}><td>{module}</td><td>{implementation}</td><td>{status}</td></tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Panel title="Operating limits">
        <ul>
          <li>Fictional records only. No real supplier questionnaires, evidence or credentials.</li>
          <li>Evidence filenames are references, not uploaded files; there is no malware scanning.</li>
          <li>Scores are decision aids pending faculty/practitioner validation; no score approves a supplier or certifies compliance.</li>
          <li>No production deployment, remote migration or repository publishing was performed during this build.</li>
        </ul>
      </Panel>
    </>
  );
}
