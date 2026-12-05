import Link from "next/link";
import { getExceptions, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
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

export default async function ExceptionsPage() {
  const session = await requireSession();
  if (!can(session.role, "report.view")) {
    return (
      <PageFrame
        eyebrow="Access control"
        title="Risk exceptions"
        description="Time-limited, human-decided exceptions with compensating controls and expiry."
      >
        <Grid>
          <Surface col={12}>
            <EmptyPanel title="Access restricted">
              Your role does not have access to the exception register. This is enforced on the server.
            </EmptyPanel>
          </Surface>
        </Grid>
      </PageFrame>
    );
  }
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;
  let exceptions;
  try {
    exceptions = await getExceptions();
  } catch (error) {
    return <ErrorPanel error={error} />;
  }
  const today = new Date().toISOString().slice(0, 10);

  return (
    <PageFrame
      eyebrow="Governance"
      title="Risk exceptions"
      description="Time-limited, human-decided exceptions with compensating controls and expiry."
    >
      <Grid>
        <Surface
          col={12}
          title={`${exceptions.length} exception${exceptions.length === 1 ? "" : "s"}`}
          description="Each exception carries a rationale, compensating controls and an expiry date."
        >
          {exceptions.length === 0 ? (
            <EmptyPanel>No exceptions are visible.</EmptyPanel>
          ) : (
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Exception</TableHead>
                  <TableHead scope="col">Vendor</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Expires</TableHead>
                  <TableHead scope="col">Rationale</TableHead>
                </TableRow>
              </TableHeader>
              <TableBodyRows>
                {exceptions.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.title}</TableCell>
                    <TableCell><Link href={`/vendors/${e.vendor_id}`}>{e.vendorName}</Link></TableCell>
                    <TableCell><StatusPill status={e.status} /></TableCell>
                    <TableCell>
                      {formatDate(e.expiry_date)}
                      {e.expiry_date < today && e.status === "active" ? " — expired" : ""}
                    </TableCell>
                    <TableCell>
                      {e.rationale}
                      {e.compensating_controls ? ` Controls: ${e.compensating_controls}` : ""}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBodyRows>
            </DataTable>
          )}
          <FinePrint>An exception does not delete a finding, rewrite history or approve a vendor.</FinePrint>
        </Surface>
      </Grid>
    </PageFrame>
  );
}
