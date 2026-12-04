import type { ReactNode } from "react";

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
    <section className="panel">
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: "danger" | "warn" | "ok" }) {
  const className = tone ? `badge badge--${tone}` : "badge";
  return <span className={className}>{children}</span>;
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
  return <div className="empty">{children}</div>;
}

export function ErrorState({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "The data could not be loaded.";
  return (
    <div className="notice notice--warn" role="alert">
      <strong>Data unavailable.</strong> {message}
      <p className="muted" style={{ marginTop: ".5rem" }}>
        Check that a development Supabase project is configured and that the committed migrations are applied.
      </p>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="panel">
      <div className="stat">{value}</div>
      <div className="stat-label">{label}</div>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

export function TABLE_HEADERS({ labels }: { labels: string[] }) {
  return (
    <thead>
      <tr>
        {labels.map((label) => (
          <th key={label} scope="col">{label}</th>
        ))}
      </tr>
    </thead>
  );
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().slice(0, 10);
}
