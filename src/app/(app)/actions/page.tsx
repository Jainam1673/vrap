import Link from "next/link";
import { getActions, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, TABLE_HEADERS, formatDate } from "@/components/ui";
import { Table } from "@/components/ui/table"

export default async function ActionsPage() {
  const session = await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;
  let actions;
  try {
    actions = await getActions();
  } catch (error) {
    return <ErrorState error={error} />;
  }
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title="Findings & actions" description="Owned, due-dated remediation work with overdue states." />
      <Panel>
        {actions.length === 0 ? <EmptyState>No actions are visible to your account.</EmptyState> : (
          <Table>
            <TABLE_HEADERS labels={["Action", "Vendor", "Owner", "Due", "Status"]} />
            <tbody>
              {actions.map((a) => (
                <tr key={a.id}>
                  <td>{a.title}</td>
                  <td><Link href={`/vendors/${a.vendor_id}`}>{a.vendorName}</Link></td>
                  <td>{a.owner_name ?? "Unassigned"}</td>
                  <td>{formatDate(a.due_date)}{a.due_date && a.due_date < today && a.status !== "done" ? " — overdue" : ""}</td>
                  <td><StatusBadge status={a.status} /> {session.role === "vendor_representative" ? <small>(update on vendor page)</small> : null}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
