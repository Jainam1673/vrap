import Link from "next/link";
import { getAssessments, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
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

export default async function AssessmentsPage() {
  await requireSession();
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;
  let assessments;
  try {
    assessments = await getAssessments();
  } catch (error) {
    return <ErrorPanel error={error} />;
  }

  return (
    <PageFrame
      eyebrow="Assurance lifecycle"
      title="Assessments"
      description="Versioned questionnaires with due dates, responses and human decisions."
    >
      <Grid>
        <Surface
          col={12}
          title={`${assessments.length} assessment${assessments.length === 1 ? "" : "s"}`}
          description="Submitted versions are preserved; a reassessment creates a new version."
        >
          {assessments.length === 0 ? (
            <EmptyPanel>No assessments are visible to your account.</EmptyPanel>
          ) : (
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Vendor</TableHead>
                  <TableHead scope="col">Version</TableHead>
                  <TableHead scope="col">Due</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBodyRows>
                {assessments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell><Link href={`/assessments/${a.id}`}>{a.vendorName}</Link></TableCell>
                    <TableCell>{a.version}</TableCell>
                    <TableCell>{a.due_date ?? "Not set"}</TableCell>
                    <TableCell><StatusPill status={a.status} /></TableCell>
                    <TableCell>{a.decision ? <StatusPill status={a.decision} /> : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBodyRows>
            </DataTable>
          )}
          <FinePrint>Open a version to inspect responses, score explanations and the recorded human decision.</FinePrint>
        </Surface>
      </Grid>
    </PageFrame>
  );
}
