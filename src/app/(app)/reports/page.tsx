import Link from "next/link";
import {
  DataTable,
  EmptyPanel,
  ErrorPanel,
  FinePrint,
  Grid,
  PageFrame,
  StatCard,
  StatusPill,
  Surface,
  TableBodyRows,
} from "@/components/system";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { getReportSummary, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";

function reportDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().slice(0, 10);
}

export default async function ReportsPage() {
  const session = await requireSession();
  if (!can(session.role, "report.view")) {
    return <EmptyPanel title="Access restricted">Portfolio reports are not available to your role. This is enforced on the server.</EmptyPanel>;
  }
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;
  let report;
  try {
    report = await getReportSummary();
  } catch (error) {
    return <ErrorPanel error={error} />;
  }

  return (
    <PageFrame
      eyebrow="Portfolio assurance"
      title="Reports"
      description={`Generated ${reportDate(report.generatedAt)}. Synthetic demonstration data only — not a compliance certificate.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" nativeButton={false} render={<a href="/reports/export" />}>Export CSV</Button>
          <span className="text-sm text-muted-foreground">Print via your browser</span>
        </div>
      }
    >
      <Grid>
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <StatCard label="Vendors" value={report.vendorCount} hint="In scope" />
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <StatCard label="Assessments" value={report.assessments} hint="All versions" />
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <StatCard label="Overdue actions" value={report.overdueActions} hint="Past due and not done" alert />
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <StatCard label="Expired evidence items" value={report.expiredEvidence} hint="Validity date passed" alert />
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <StatCard label="Active exceptions" value={report.activeExceptions} hint="Currently active" />
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-4">
          <StatCard label="Resilience gaps" value={report.resilienceGaps} hint="Not at ready status" alert />
        </div>
      </Grid>

      <Surface title="Per-vendor summary" description="Latest authorized state for every visible vendor.">
        {report.vendors.length === 0 ? (
          <EmptyPanel>No vendors are visible.</EmptyPanel>
        ) : (
          <DataTable>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Vendor</TableHead>
                  <TableHead scope="col">Latest version</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Decision</TableHead>
                  <TableHead scope="col">Resilience</TableHead>
                </TableRow>
              </TableHeader>
              <TableBodyRows>
                {report.vendors.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell><Link href={`/vendors/${v.id}`}>{v.name}</Link></TableCell>
                    <TableCell>{v.latestAssessment?.version ?? "—"}</TableCell>
                    <TableCell>{v.latestAssessment ? <StatusPill status={v.latestAssessment.status} /> : "—"}</TableCell>
                    <TableCell>{v.latestAssessment?.decision ? <StatusPill status={v.latestAssessment.decision} /> : "—"}</TableCell>
                    <TableCell>{v.resilience ? <StatusPill status={v.resilience.readiness_status} /> : "Not recorded"}</TableCell>
                  </TableRow>
                ))}
              </TableBodyRows>
            </Table>
          </DataTable>
        )}
        <FinePrint>Use your browser&apos;s print command for a paper or PDF copy. Scores are decision aids; they do not certify compliance.</FinePrint>
      </Surface>
    </PageFrame>
  );
}
