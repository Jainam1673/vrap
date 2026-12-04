import Link from "next/link";
import { getAssessments, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, TABLE_HEADERS } from "@/components/ui";
import { Table } from "@/components/ui/table"

export default async function AssessmentsPage() {
  await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;
  let assessments;
  try {
    assessments = await getAssessments();
  } catch (error) {
    return <ErrorState error={error} />;
  }

  return (
    <>
      <PageHeader title="Assessments" description="Versioned questionnaires with due dates, responses and human decisions." />
      <Panel>
        {assessments.length === 0 ? <EmptyState>No assessments are visible to your account.</EmptyState> : (
          <Table>
            <TABLE_HEADERS labels={["Vendor", "Version", "Due", "Status", "Decision"]} />
            <tbody>
              {assessments.map((a) => (
                <tr key={a.id}>
                  <td><Link href={`/assessments/${a.id}`}>{a.vendorName}</Link></td>
                  <td>{a.version}</td>
                  <td>{a.due_date ?? "Not set"}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>{a.decision ? <StatusBadge status={a.decision} /> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
