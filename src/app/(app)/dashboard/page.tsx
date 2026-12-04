import Link from "next/link";
import { getDashboardData, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { EmptyState, ErrorState, PageHeader, Panel, Stat, StatusBadge, TABLE_HEADERS, formatDate } from "@/components/ui";

export default async function DashboardPage() {
  const session = await requireSession();
  if (!isConfigured()) {
    return (
      <>
        <PageHeader title="Dashboard" description="Triage view for vendor assurance work." />
        <ErrorState error="Supabase is not configured." />
      </>
    );
  }

  let data;
  try {
    data = await getDashboardData(session.role);
  } catch (error) {
    return <ErrorState error={error} />;
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={data.scoped ? "Your assigned vendor work only." : "Portfolio triage — not a substitute for vendor records or rationale."}
      />

      <div className="grid grid-3" style={{ marginBottom: "1rem" }}>
        <Stat label="Vendors in scope" value={data.vendorCount} />
        <Stat label="Overdue assessments" value={data.overdueAssessments.length} />
        <Stat label="Overdue actions" value={data.overdueActions.length} />
        <Stat label="Evidence needing attention" value={data.staleEvidence.length} />
        {!data.scoped ? <Stat label="Pending decisions" value={data.pendingDecisions.length} /> : null}
      </div>

      <div className="grid grid-2">
        <Panel title="Priority review queue">
          {data.overdueAssessments.length === 0 ? <EmptyState>No overdue assessments.</EmptyState> : (
            <table>
              <TABLE_HEADERS labels={["Assessment", "Vendor", "Due", "Status"]} />
              <tbody>
                {data.overdueAssessments.map((a) => (
                  <tr key={a.id}>
                    <td><Link href={`/assessments/${a.id}`}>Version {a.version}</Link></td>
                    <td>{a.vendor?.name ?? "Restricted"}</td>
                    <td>{formatDate(a.due_date)}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        <Panel title="Evidence freshness">
          {data.staleEvidence.length === 0 ? <EmptyState>No stale or expired evidence in scope.</EmptyState> : (
            <ul>
              {data.staleEvidence.slice(0, 12).map((e) => (
                <li key={e.id}>
                  <strong>{e.title}</strong> — valid until {formatDate(e.valid_until)}
                  {" "}<StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          )}
          <p className="muted">Missing or stale evidence is an assurance gap, not proof a control failed.</p>
        </Panel>

        <Panel title="Reassessments due">
          {data.reassessmentsDue.length === 0 ? <EmptyState>Nothing due.</EmptyState> : (
            <ul>
              {data.reassessmentsDue.map((v) => (
                <li key={v.id}>
                  <Link href={`/vendors/${v.id}`}>{v.name}</Link> — {formatDate(v.next_reassessment_date)}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {!data.scoped ? (
          <Panel title="Recent audit activity">
            {data.recentAudit.length === 0 ? <EmptyState>No recorded activity.</EmptyState> : (
              <ul>
                {data.recentAudit.map((event) => (
                  <li key={event.id}>
                    <strong>{event.action}</strong> — {event.entity_type} — {formatDate(event.created_at)}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        ) : null}
      </div>
    </>
  );
}
