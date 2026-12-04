import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge as ShadcnBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="stack" style={{ marginBottom: "1.25rem" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1>{title}</h1>
          {description ? <p className="muted">{description}</p> : null}
        </div>
        {actions}
      </div>
    </header>
  );
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Card className="gap-3 py-4">
      {title ? (
        <CardHeader>
          <CardTitle className="text-base">{title}</CardTitle>
        </CardHeader>
      ) : null}
      <CardContent className="px-4">{children}</CardContent>
    </Card>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: "danger" | "warn" | "ok" }) {
  const variant = tone === "danger" ? "destructive" : tone === "warn" ? "outline" : tone === "ok" ? "secondary" : "default";
  return <ShadcnBadge variant={variant}>{children}</ShadcnBadge>;
}

/** Status is always written as text, never conveyed by colour alone. */
export function StatusBadge({ status }: { status: string }) {
  const value = status.toLowerCase();
  const tone =
    /reject|fail|expired|overdue|critical|high|not_ready|retired/.test(value)
      ? "danger"
      : /partial|pending|review|proposed|stale|clarification|elevated|needs_attention|conditional|draft/.test(value)
        ? "warn"
        : /verified|pass|ready|done|approved|active|low|moderate/.test(value)
          ? "ok"
          : undefined;
  return <Badge tone={tone}>{status.replaceAll("_", " ")}</Badge>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <Empty className="min-h-24 border-dashed py-6">
      <EmptyHeader>
        <EmptyTitle className="text-sm">Nothing to show</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "The data could not be loaded.";
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>Data unavailable.</AlertTitle>
      <AlertDescription>
        {message}
        <p className="mt-2 text-muted-foreground">
          Check that a development Supabase project is configured and that the committed migrations are applied.
        </p>
      </AlertDescription>
    </Alert>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="gap-1 py-4">
      <CardContent className="px-4">
        <div className="text-2xl font-semibold">{value}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
        {hint ? <small>{hint}</small> : null}
      </CardContent>
    </Card>
  );
}

export function TABLE_HEADERS({ labels }: { labels: string[] }) {
  return (
    <TableHeader>
      <TableRow>
        {labels.map((label) => (
          <TableHead key={label} scope="col">{label}</TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().slice(0, 10);
}
