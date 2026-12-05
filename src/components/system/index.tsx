import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import styles from "./system.module.css";

export function PageFrame({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.frame}>
      <header className={styles.header}>
        <div>
          {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
          <h1 className={styles.title}>{title}</h1>
          {description ? <p className={styles.description}>{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function Surface({
  title,
  description,
  actions,
  children,
  className,
  col = 12,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  col?: 4 | 6 | 8 | 12;
}) {
  const colClass = { 4: styles.col4, 6: styles.col6, 8: styles.col8, 12: styles.col12 }[col];
  return (
    <section className={cn(colClass, styles.surface, className)}>
      {title || actions ? (
        <div className={styles.surfaceHead}>
          <div>
            {title ? <h2 className={styles.surfaceTitle}>{title}</h2> : null}
            {description ? <p className={styles.surfaceDescription}>{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Grid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(styles.grid, className)}>{children}</div>;
}

export function StatCard({
  label,
  value,
  hint,
  alert,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  alert?: boolean;
}) {
  return (
    <div className={cn(styles.stat, alert && styles.statAlert)}>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statValue}>{value}</p>
      {hint ? <p className={styles.statHint}>{hint}</p> : null}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const value = status.toLowerCase();
  const variant =
    /reject|fail|expired|overdue|critical|high|not_ready|retired/.test(value)
      ? "destructive"
      : /partial|pending|review|proposed|stale|clarification|medium|needs_attention|conditional|draft/.test(value)
        ? "outline"
        : /verified|pass|ready|done|approved|active|low/.test(value)
          ? "secondary"
          : "default";
  return <Badge variant={variant}>{status.replaceAll("_", " ")}</Badge>;
}

export function EmptyPanel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className={styles.empty}>
      {title ? <div className={styles.emptyTitle}>{title}</div> : null}
      <div>{children}</div>
    </div>
  );
}

export function ErrorPanel({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "The data could not be loaded.";
  return (
    <Alert variant="destructive">
      <AlertTitle>Data unavailable</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className={styles.formGrid}>{children}</div>;
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className={styles.formActions}>{children}</div>;
}

export function DataTable({ children }: { children: ReactNode }) {
  return (
    <div className={styles.tableWrap}>
      <Table>{children}</Table>
    </div>
  );
}

export function TableBodyRows({ children }: { children: ReactNode }) {
  return <TableBody>{children}</TableBody>;
}

export function FinePrint({ children }: { children: ReactNode }) {
  return <p className={styles.fine}>{children}</p>;
}

export function EmptyState({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <Empty className="min-h-24 border-dashed py-6">
      <EmptyHeader>
        {title ? <EmptyTitle className="text-sm">{title}</EmptyTitle> : null}
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
