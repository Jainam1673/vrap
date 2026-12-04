import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  ClipboardList,
  FileWarning,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getDashboardData, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { StatusBadge, formatDate } from "@/components/ui";

function Kpi({
  label,
  value,
  icon: Icon,
  hint,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof Users;
  hint: string;
  tone?: "destructive" | "secondary" | "outline";
}) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="pb-0">
        <CardDescription className="flex items-center gap-2 text-xs">
          <Icon data-icon="inline-start" />
          {label}
        </CardDescription>
        <CardAction>
          <Badge variant={tone ?? "secondary"}>{value}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        <div className="text-3xl font-semibold tracking-tight">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="px-4">{children}</CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const session = await requireSession();
  if (!isConfigured()) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <Alert variant="destructive">
          <AlertTitle>Supabase is not configured.</AlertTitle>
          <AlertDescription>Set the public environment variables described in .env.example.</AlertDescription>
        </Alert>
      </div>
    );
  }

  let data;
  try {
    data = await getDashboardData(session.role);
  } catch (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Data unavailable.</AlertTitle>
        <AlertDescription>{error instanceof Error ? error.message : "Unknown error"}</AlertDescription>
      </Alert>
    );
  }

  const maxTier = Math.max(1, ...data.riskTiers.map((tier) => tier.count));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Workspace</span>
            <span>/</span>
            <span className="text-foreground">Dashboard</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Assurance overview</h1>
          <p className="text-sm text-muted-foreground">
            {data.scoped
              ? "Your assigned vendor work only."
              : "Live triage of vendor exposure, evidence and follow-up work."}
          </p>
        </div>
        <Button variant="outline" nativeButton={false} render={<Link href="/reports" />}>
          Open reports
          <ArrowUpRight data-icon="inline-end" />
        </Button>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Portfolio statistics">
        <Kpi label="Vendors in scope" value={data.vendorCount} icon={Users} hint="Visible under your role and RLS scope" />
        <Kpi label="Overdue assessments" value={data.overdueAssessments.length} icon={ClipboardList} hint="Past the recorded due date" tone="destructive" />
        <Kpi label="Overdue actions" value={data.overdueActions.length} icon={AlertTriangle} hint="Open or in progress past due" tone="destructive" />
        <Kpi label="Evidence needing attention" value={data.staleEvidence.length} icon={FileWarning} hint="Stale, expired or unlinked metadata" tone="outline" />
        {!data.scoped ? (
          <Kpi label="Pending decisions" value={data.pendingDecisions.length} icon={ShieldCheck} hint="Awaiting an approver decision" />
        ) : null}
        {!data.scoped ? (
          <Kpi label="Open findings" value={data.openFindings} icon={AlertTriangle} hint="Not yet closed" />
        ) : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Priority review queue" description="Assessments that need attention first">
          {data.overdueAssessments.length === 0 ? (
            <Empty className="border-dashed py-8">
              <EmptyHeader>
                <EmptyTitle>No overdue assessments</EmptyTitle>
                <EmptyDescription>The review queue is clear.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableBody>
                {data.overdueAssessments.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell className="font-medium">
                      <Link className="underline" href={`/assessments/${assessment.id}`}>
                        Version {assessment.version}
                      </Link>
                    </TableCell>
                    <TableCell>{assessment.vendor?.name ?? "Restricted"}</TableCell>
                    <TableCell>{formatDate(assessment.due_date)}</TableCell>
                    <TableCell><StatusBadge status={assessment.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Section>

        <Section title="Evidence freshness" description="Metadata requiring review or renewal">
          {data.staleEvidence.length === 0 ? (
            <Empty className="border-dashed py-8">
              <EmptyHeader>
                <EmptyTitle>No stale evidence</EmptyTitle>
                <EmptyDescription>All in-scope evidence is current.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {data.staleEvidence.slice(0, 10).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{item.title}</span>
                  <span className="text-muted-foreground">{formatDate(item.valid_until)}</span>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Missing evidence is an assurance gap, not proof a control failed.
          </p>
        </Section>

        {!data.scoped ? (
          <Section title="Inherent risk tiers" description="Persisted, versioned score records">
            {data.riskTiers.length === 0 ? (
              <Empty className="border-dashed py-8">
                <EmptyHeader>
                  <EmptyTitle>No scores recorded</EmptyTitle>
                  <EmptyDescription>Scores are saved when a reviewer records a recommendation.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.riskTiers.map((tier) => (
                  <li key={tier.band} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-sm">
                      <StatusBadge status={tier.band} />
                      <span className="font-medium">{tier.count}</span>
                    </div>
                    <Progress value={Math.round((tier.count / maxTier) * 100)} aria-label={`${tier.band} tier count`} />
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Illustrative bands; a score never decides a case.</p>
          </Section>
        ) : null}

        {!data.scoped ? (
          <Section title="Resilience watch" description="Readiness shown separately from cyber risk">
            {data.resilienceWatch.length === 0 ? (
              <Empty className="border-dashed py-8">
                <EmptyHeader>
                  <EmptyTitle>No resilience gaps recorded</EmptyTitle>
                  <EmptyDescription>All resilience records are marked ready.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {data.resilienceWatch.map((item) => (
                  <li key={item.vendorId} className="flex items-center justify-between gap-4">
                    <Link className="underline" href={`/vendors/${item.vendorId}`}>{item.name}</Link>
                    <StatusBadge status={item.status} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}

        <Section title="Reassessments due" description="Scheduled review horizons">
          {data.reassessmentsDue.length === 0 ? (
            <Empty className="border-dashed py-8">
              <EmptyHeader>
                <EmptyTitle>Nothing due</EmptyTitle>
                <EmptyDescription>No reassessment dates have passed.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {data.reassessmentsDue.map((vendor) => (
                <li key={vendor.id} className="flex items-center justify-between gap-4">
                  <Link className="underline" href={`/vendors/${vendor.id}`}>{vendor.name}</Link>
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <CalendarClock data-icon="inline-start" />
                    {formatDate(vendor.next_reassessment_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {!data.scoped ? (
          <Section title="Recent audit activity" description="Real events recorded by authorized actions">
            {data.recentAudit.length === 0 ? (
              <Empty className="border-dashed py-8">
                <EmptyHeader>
                  <EmptyTitle>No activity yet</EmptyTitle>
                  <EmptyDescription>Actions will be recorded here as they occur.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {data.recentAudit.map((event) => (
                  <li key={event.id} className="flex items-center justify-between gap-4">
                    <span>{event.action.replaceAll(".", " ")}</span>
                    <span className="text-muted-foreground">{formatDate(event.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}
      </div>

      <Separator />
      <p className="text-center text-xs text-muted-foreground">
        Every indicator is derived from authorized Supabase records. Scores are decision aids, not certifications.
      </p>
    </div>
  );
}
