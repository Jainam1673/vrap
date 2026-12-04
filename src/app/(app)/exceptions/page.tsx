import Link from "next/link";
import { getExceptions, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, TABLE_HEADERS, formatDate } from "@/components/ui";
import { Table } from "@/components/ui/table"

export default async function ExceptionsPage() {
  const session = await requireSession();
  if (!can(session.role, "report.view")) {
    return <EmptyState>Your role does not have access to the exception register. This is enforced on the server.</EmptyState>;
  }
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;
  let exceptions;
  try {
    exceptions = await getExceptions();
  } catch (error) {
    return <ErrorState error={error} />;
  }
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Risk exceptions" description="Time-limited, human-decided exceptions with compensating controls and expiry." />
      <Panel>
        {exceptions.length === 0 ? <EmptyState>No exceptions are visible.</EmptyState> : (
          <Table>
            <TABLE_HEADERS labels={["Exception", "Vendor", "Status", "Expires", "Rationale"]} />
            <tbody>
              {exceptions.map((e) => (
                <tr key={e.id}>
                  <td>{e.title}</td>
                  <td><Link href={`/vendors/${e.vendor_id}`}>{e.vendorName}</Link></td>
                  <td><StatusBadge status={e.status} /></td>
                  <td>{formatDate(e.expiry_date)}{e.expiry_date < today && e.status === "active" ? " — expired" : ""}</td>
                  <td>{e.rationale}{e.compensating_controls ? ` Controls: ${e.compensating_controls}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
