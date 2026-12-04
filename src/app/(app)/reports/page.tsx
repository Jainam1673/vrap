import Link from "next/link";
import { getReportSummary, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { EmptyState, ErrorState, PageHeader, Panel, Stat, StatusBadge, TABLE_HEADERS, formatDate } from "@/components/ui";
import { Table } from "@/components/ui/table"
import { Button } from "@/components/ui/button"

export default async function ReportsPage() {
  const session = await requireSession();
  if (!can(session.role, "report.view")) {
    return <EmptyState>Portfolio reports are not available to your role. This is enforced on the server.</EmptyState>;
  }
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;
  let report;
  try {
    report = await getReportSummary();
  } catch (error) {
    return <ErrorState error={error} />;
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description={`Generated ${formatDate(report.generatedAt)}. Synthetic demonstration data only — not a compliance certificate.`}
        actions={
          <div className="row">
            <Button variant="outline" nativeButton={false} render={<a href="/reports/export" />}>Export CSV</Button>
            <span className="muted">Print via your browser</span>
          </div>
        }
      />
      <div className="grid grid-3" style={{ marginBottom: "1rem" }}>
        <Stat label="Vendors" value={report.vendorCount} />
        <Stat label="Assessments" value={report.assessments} />
        <Stat label="Overdue actions" value={report.overdueActions} />
        <Stat label="Expired evidence items" value={report.expiredEvidence} />
        <Stat label="Active exceptions" value={report.activeExceptions} />
        <Stat label="Resilience gaps" value={report.resilienceGaps} />
      </div>
      <Panel title="Per-vendor summary">
        {report.vendors.length === 0 ? <EmptyState>No vendors are visible.</EmptyState> : (
          <Table>
            <TABLE_HEADERS labels={["Vendor", "Latest version", "Status", "Decision", "Resilience"]} />
            <tbody>
              {report.vendors.map((v) => (
                <tr key={v.id}>
                  <td><Link href={`/vendors/${v.id}`}>{v.name}</Link></td>
                  <td>{v.latestAssessment?.version ?? "—"}</td>
                  <td>{v.latestAssessment ? <StatusBadge status={v.latestAssessment.status} /> : "—"}</td>
                  <td>{v.latestAssessment?.decision ? <StatusBadge status={v.latestAssessment.decision} /> : "—"}</td>
                  <td>{v.resilience ? <StatusBadge status={v.resilience.readiness_status} /> : "Not recorded"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="muted">Use your browser&apos;s print command for a paper or PDF copy. Scores are decision aids; they do not certify compliance.</p>
      </Panel>
    </>
  );
}
