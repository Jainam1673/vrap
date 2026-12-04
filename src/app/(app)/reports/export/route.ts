import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { getReportSummary } from "@/lib/data/queries";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const session = await requireSession();
  if (!can(session.role, "report.view")) {
    return new Response("Forbidden", { status: 403 });
  }

  const report = await getReportSummary();
  const header = [
    "vendor",
    "category",
    "lifecycle_status",
    "latest_assessment_version",
    "latest_assessment_status",
    "decision",
    "next_reassessment_date",
    "resilience_status",
  ];
  const rows = report.vendors.map((vendor) => [
    vendor.name,
    vendor.category,
    vendor.lifecycle_status,
    vendor.latestAssessment?.version,
    vendor.latestAssessment?.status,
    vendor.latestAssessment?.decision,
    vendor.next_reassessment_date,
    vendor.resilience?.readiness_status,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vrap-portfolio-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
