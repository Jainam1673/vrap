import Link from "next/link";
import { getActions, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { formatDate } from "@/lib/format";
import {
  DataTable,
  EmptyPanel,
  ErrorPanel,
  FinePrint,
  Grid,
  PageFrame,
  StatusPill,
  Surface,
  TableBodyRows,
} from "@/components/system";
import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function ActionsPage() {
  const session = await requireSession();
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;
  let actions;
  try {
    actions = await getActions();
  } catch (error) {
    return <ErrorPanel error={error} />;
  }
  const today = new Date().toISOString().slice(0, 10);

  return (
    <PageFrame
      eyebrow="Remediation"
      title="Findings & actions"
      description="Owned, due-dated remediation work with overdue states."
    >
      <Grid>
        <Surface
          col={12}
          title={`${actions.length} action${actions.length === 1 ? "" : "s"}`}
          description="Open work is tracked to an owner and a review date."
        >
          {actions.length === 0 ? (
            <EmptyPanel>No actions are visible to your account.</EmptyPanel>
          ) : (
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Action</TableHead>
                  <TableHead scope="col">Vendor</TableHead>
                  <TableHead scope="col">Owner</TableHead>
                  <TableHead scope="col">Due</TableHead>
                  <TableHead scope="col">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBodyRows>
                {actions.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.title}</TableCell>
                    <TableCell><Link href={`/vendors/${a.vendor_id}`}>{a.vendorName}</Link></TableCell>
                    <TableCell>{a.owner_name ?? "Unassigned"}</TableCell>
                    <TableCell>
                      {formatDate(a.due_date)}
                      {a.due_date && a.due_date < today && a.status !== "done" ? " — overdue" : ""}
                    </TableCell>
                    <TableCell>
                      <StatusPill status={a.status} />
                      {session.role === "vendor_representative" ? <FinePrint>(update on vendor page)</FinePrint> : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBodyRows>
            </DataTable>
          )}
          <FinePrint>Overdue is calculated from the recorded due date; a completed action is never shown as overdue.</FinePrint>
        </Surface>
      </Grid>
    </PageFrame>
  );
}
