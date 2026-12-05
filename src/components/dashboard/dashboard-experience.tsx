"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { ArrowUpRight } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { DashboardData } from "@/lib/data/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { StatusPill } from "@/components/system";
import { can, type Role } from "@/lib/domain/authz";
import styles from "./dashboard.module.css";

const riskChartConfig = {
  count: { label: "Vendors", color: "#6f8cff" },
} satisfies ChartConfig;

const trendChartConfig = {
  count: { label: "Events", color: "#35c4b5" },
} satisfies ChartConfig;

const factorChartConfig = {
  average: { label: "Average rating", color: "#6f8cff" },
} satisfies ChartConfig;

const attentionChartConfig = {
  value: { label: "Items" },
  evidence: { label: "Evidence", color: "#6f8cff" },
  assessments: { label: "Assessments", color: "#ff7a59" },
  actions: { label: "Actions", color: "#ffc857" },
  reassessments: { label: "Reassessments", color: "#35c4b5" },
} satisfies ChartConfig;

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia(reducedMotionQuery).matches;
}

function getServerReducedMotionSnapshot() {
  return false;
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );
}

function KineticValue({ value, reduced }: { value: number; reduced: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) {
      node.textContent = String(value);
      return;
    }
    let frame = 0;
    const started = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = String(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span ref={ref}>{value}</span>;
}

function Metric({
  label,
  value,
  hint,
  reduced,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  reduced: boolean;
  tone?: "alert" | "calm";
}) {
  return (
    <div className={`${styles.metric} ${tone === "alert" ? styles.metricAlert : ""}`} data-reveal>
      <p className={styles.metricLabel}>{label}</p>
      <p className={styles.metricValue}>
        <KineticValue value={value} reduced={reduced} />
      </p>
      <p className={styles.metricHint}>{hint}</p>
    </div>
  );
}

function MagneticReports() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || window.matchMedia("(pointer: coarse)").matches) return;
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const move = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      x = (event.clientX - box.left - box.width / 2) * 0.22;
      y = (event.clientY - box.top - box.height / 2) * 0.22;
      if (!frame) {
        frame = requestAnimationFrame(() => {
          node.style.setProperty("--mx", `${x}px`);
          node.style.setProperty("--my", `${y}px`);
          frame = 0;
        });
      }
    };
    const leave = () => {
      node.style.setProperty("--mx", "0px");
      node.style.setProperty("--my", "0px");
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reduced]);

  return (
    <div ref={ref} className={styles.magnetic}>
      <Button variant="outline" render={<Link href="/reports" />}>
        Open reports
        <ArrowUpRight data-icon="inline-end" />
      </Button>
    </div>
  );
}

function CustomCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || window.matchMedia("(pointer: coarse)").matches) return;
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const target = { x: -100, y: -100 };
    const current = { x: -100, y: -100 };
    const move = (event: PointerEvent) => {
      target.x = event.clientX;
      target.y = event.clientY;
      node.dataset.active = "true";
    };
    const tick = () => {
      current.x += (target.x - current.x) * 0.16;
      current.y += (target.y - current.y) * 0.16;
      node.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", move, { passive: true });
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, [reduced]);
  return <div ref={ref} className={styles.cursor} aria-hidden="true" />;
}

function RiskPosture({ data, reduced }: { data: DashboardData; reduced: boolean }) {
  return (
    <section className={`${styles.card} ${styles.cardWide}`} data-reveal>
      <div className={styles.cardHead}>
        <div>
          <p className={styles.eyebrow}>Risk engine</p>
          <h2 className={styles.cardTitle}>Inherent risk tiers</h2>
        </div>
        <Badge variant="outline">Persisted · versioned</Badge>
      </div>
      {data.riskTiers.length === 0 ? (
        <p className={styles.muted}>No persisted score records yet.</p>
      ) : (
        <ChartContainer config={riskChartConfig} className={styles.chartFrame}>
          <BarChart data={data.riskTiers} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="band" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
              {data.riskTiers.map((tier) => (
                <Cell
                  key={tier.band}
                  fill={
                    tier.band === "critical" ? "#ff7a59" : tier.band === "high" ? "#ffc857" : tier.band === "medium" ? "#8fa8ff" : "#35c4b5"
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
      <div className={styles.legend}>
        <span>Low 0–39</span><span>Medium 40–59</span><span>High 60–79</span><span>Critical 80–100</span>
      </div>
      {!reduced && data.riskPosture.length > 0 ? (
        <div className={styles.postureRail} aria-label="Latest vendor risk scores">
          {data.riskPosture.map((item) => (
            <Link key={item.vendorId} href={`/vendors/${item.vendorId}`} className={styles.postureItem}>
              <span className={styles.postureName}>{item.name}</span>
              <StatusPill status={item.band} />
              <span className={styles.postureScore}>{item.score.toFixed(1)}</span>
            </Link>
          ))}
        </div>
      ) : null}
      <p className={styles.finePrint}>Decision aid only — never an approval or certification.</p>
    </section>
  );
}

function PrioritySignals({ data }: { data: DashboardData }) {
  const criticalVendors = data.riskPosture.filter((item) => item.band === "critical" || item.band === "high").length;
  const signals = [
    { level: "critical", label: "High / critical vendor scores", count: criticalVendors, href: "/vendors?risk=high" },
    { level: "high", label: "Overdue assessments", count: data.overdueAssessments.length, href: "/assessments" },
    { level: "high", label: "Overdue remediation actions", count: data.overdueActions.length, href: "/actions" },
    { level: "medium", label: "Evidence needing attention", count: data.staleEvidence.length, href: "/vendors" },
    { level: "medium", label: "Awaiting approver decision", count: data.pendingDecisions.length, href: "/assessments" },
    { level: "low", label: "Resilience gaps", count: data.resilienceWatch.length, href: "/vendors" },
  ];
  return (
    <section className={styles.commandStrip} data-reveal aria-label="Priority signals">
      <div className={styles.commandHead}>
        <div>
          <p className={styles.commandKicker}>Triage board</p>
          <h2 className={styles.commandTitle}>Priority signals</h2>
        </div>
        <span className={styles.commandMeta}>Ranked by severity · click to investigate</span>
      </div>
      <ul className={styles.signalList}>
        {signals.map((signal) => (
          <li key={signal.label} className={styles.signalRow}>
            <Link href={signal.href} className={styles.signalLink}>
              <span className={`${styles.signalDot} ${styles[`dot_${signal.level}`]}`} aria-hidden="true" />
              <span className={styles.signalLevel}>{signal.level}</span>
              <span className={styles.signalLabel}>{signal.label}</span>
              <span className={styles.signalCount}>{signal.count}</span>
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function VendorMatrix({ data }: { data: DashboardData }) {
  if (data.vendorFactors.length === 0 || data.scoped) return null;
  const columns = [
    ["serviceCriticality", "Service"],
    ["dataSensitivity", "Data"],
    ["systemAccess", "Access"],
    ["geographicExposure", "Geo"],
  ] as const;
  return (
    <section className={`${styles.card} ${styles.cardWide}`} data-reveal>
      <div className={styles.cardHead}>
        <div>
          <p className={styles.eyebrow}>Exposure matrix</p>
          <h2 className={styles.cardTitle}>Vendor factor heatmap</h2>
        </div>
        <Badge variant="outline">1 = low · 5 = high</Badge>
      </div>
      <div className={styles.matrixWrap}>
        <table className={styles.matrix}>
          <thead>
            <tr>
              <th scope="col">Vendor</th>
              {columns.map(([, label]) => <th key={label} scope="col">{label}</th>)}
              <th scope="col">Band</th>
            </tr>
          </thead>
          <tbody>
            {data.vendorFactors.map((vendor) => (
              <tr key={vendor.id}>
                <th scope="row">
                  <Link href={`/vendors/${vendor.id}`} className="underline">{vendor.name}</Link>
                </th>
                {columns.map(([key]) => {
                  const value = vendor[key];
                  return (
                    <td key={key}>
                      <span className={styles.heatCell} data-level={value} aria-label={`${value} of 5`}>{value}</span>
                    </td>
                  );
                })}
                <td>{vendor.band ? <StatusPill status={vendor.band} /> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.finePrint}>Numbers are shown alongside intensity; colour is never the only signal.</p>
    </section>
  );
}

function AnalyticsGrid({ data }: { data: DashboardData }) {
  const attention = [
    { key: "evidence", label: "Evidence", value: data.staleEvidence.length },
    { key: "assessments", label: "Assessments", value: data.overdueAssessments.length },
    { key: "actions", label: "Actions", value: data.overdueActions.length },
    { key: "reassessments", label: "Reassessments", value: data.reassessmentsDue.length },
  ];

  return (
    <>
      <section className={`${styles.card} ${styles.cardThird}`} data-reveal>
        <div className={styles.cardHead}>
          <div>
            <p className={styles.eyebrow}>Timeline</p>
            <h2 className={styles.cardTitle}>Audit activity trend</h2>
          </div>
          <Badge variant="secondary">14 days</Badge>
        </div>
        {data.auditTrend.length === 0 ? (
          <p className={styles.muted}>No activity in this window.</p>
        ) : (
          <ChartContainer config={trendChartConfig} className={styles.chartFrame}>
            <AreaChart data={data.auditTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#35c4b5" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#35c4b5" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={24} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area type="monotone" dataKey="count" stroke="#35c4b5" fill="url(#trendFill)" strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ChartContainer>
        )}
      </section>

      <section className={`${styles.card} ${styles.cardThird}`} data-reveal>
        <div className={styles.cardHead}>
          <div>
            <p className={styles.eyebrow}>Exposure profile</p>
            <h2 className={styles.cardTitle}>Average factor ratings</h2>
          </div>
          <Badge variant="outline">1–5 scale</Badge>
        </div>
        <ChartContainer config={factorChartConfig} className={styles.chartFrame}>
          <BarChart data={data.factorProfile} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis type="number" domain={[0, 5]} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={112} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="average" fill="#6f8cff" radius={[0, 6, 6, 0]} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      </section>

      <section className={`${styles.card} ${styles.cardThird}`} data-reveal>
        <div className={styles.cardHead}>
          <div>
            <p className={styles.eyebrow}>Triage mix</p>
            <h2 className={styles.cardTitle}>Items needing attention</h2>
          </div>
        </div>
        <ChartContainer config={attentionChartConfig} className={styles.chartFrame}>
          <PieChart>
            <Pie data={attention} dataKey="value" nameKey="label" innerRadius={42} outerRadius={68} paddingAngle={3} isAnimationActive={false}>
              {attention.map((entry) => (
                <Cell
                  key={entry.key}
                  fill={
                    entry.key === "evidence" ? "#6f8cff" : entry.key === "assessments" ? "#ff7a59" : entry.key === "actions" ? "#ffc857" : "#35c4b5"
                  }
                />
              ))}
            </Pie>
            <ChartTooltip content={<ChartTooltipContent />} />
          </PieChart>
        </ChartContainer>
        <div className={styles.legend}>
          {attention.map((entry) => (
            <span key={entry.key}>{entry.label}: {entry.value}</span>
          ))}
        </div>
      </section>
    </>
  );
}

function QueueSection({ data }: { data: DashboardData }) {
  return (
    <section className={styles.card} data-reveal>
      <div className={styles.cardHead}>
        <div>
          <p className={styles.eyebrow}>Attention</p>
          <h2 className={styles.cardTitle}>Priority review queue</h2>
        </div>
        <span className={styles.count}>{data.overdueAssessments.length}</span>
      </div>
      {data.overdueAssessments.length === 0 ? (
        <p className={styles.muted}>No overdue assessments.</p>
      ) : (
        <ul className={styles.list}>
          {data.overdueAssessments.map((assessment) => (
            <li key={assessment.id} className={styles.listRow}>
              <Link href={`/assessments/${assessment.id}`}>Version {assessment.version}</Link>
              <span className={styles.muted}>{assessment.vendor?.name ?? "Restricted"}</span>
              <StatusPill status={assessment.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EvidenceSection({ data }: { data: DashboardData }) {
  return (
    <section className={styles.card} data-reveal>
      <div className={styles.cardHead}>
        <div>
          <p className={styles.eyebrow}>Freshness</p>
          <h2 className={styles.cardTitle}>Evidence needing attention</h2>
        </div>
        <span className={styles.count}>{data.staleEvidence.length}</span>
      </div>
      {data.staleEvidence.length === 0 ? (
        <p className={styles.muted}>All in-scope evidence is current.</p>
      ) : (
        <ul className={styles.list}>
          {data.staleEvidence.slice(0, 6).map((item) => (
            <li key={item.id} className={styles.listRow}>
              <span>{item.title}</span>
              <span className={styles.muted}>{formatDate(item.valid_until)}</span>
              <StatusPill status={item.status} />
            </li>
          ))}
        </ul>
      )}
      <p className={styles.finePrint}>Stale evidence is an assurance gap, not proof a control failed.</p>
    </section>
  );
}

function ResilienceSection({ data }: { data: DashboardData }) {
  return (
    <section className={styles.card} data-reveal>
      <div className={styles.cardHead}>
        <div>
          <p className={styles.eyebrow}>Continuity</p>
          <h2 className={styles.cardTitle}>Resilience watch</h2>
        </div>
      </div>
      {data.resilienceWatch.length === 0 ? (
        <p className={styles.muted}>No resilience gaps recorded.</p>
      ) : (
        <ul className={styles.list}>
          {data.resilienceWatch.map((item) => (
            <li key={item.vendorId} className={styles.listRow}>
              <Link href={`/vendors/${item.vendorId}`}>{item.name}</Link>
              <StatusPill status={item.status} />
            </li>
          ))}
        </ul>
      )}
      <p className={styles.finePrint}>Readiness is separate from cyber residual risk.</p>
    </section>
  );
}

function AuditSection({ data }: { data: DashboardData }) {
  return (
    <section className={`${styles.card} ${styles.cardWide}`} data-reveal>
      <div className={styles.cardHead}>
        <div>
          <p className={styles.eyebrow}>Traceability</p>
          <h2 className={styles.cardTitle}>Recent audit activity</h2>
        </div>
        <Badge variant="secondary">Append-only</Badge>
      </div>
      {data.recentAudit.length === 0 ? (
        <p className={styles.muted}>No recorded activity.</p>
      ) : (
        <div className={styles.timeline}>
          {data.recentAudit.map((event) => (
            <div key={event.id} className={styles.timelineRow}>
              <span className={styles.timelineDot} aria-hidden="true" />
              <span>{event.action.replaceAll(".", " ")}</span>
              <span className={styles.muted}>{formatDate(event.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function DashboardExperience({ data, role }: { data: DashboardData; role: Role }) {
  const reduced = useReducedMotion();
  const mayViewReports = can(role, "report.view");



  return (
    <div className={styles.page}>
      <CustomCursor />

      <header className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroGrid} aria-hidden="true" />
        <div className={styles.heroContent}>
          <p className={styles.heroKicker}>Vendor assurance intelligence</p>
          <h1 className={styles.heroTitle}>
            Assurance<br />
            <span>overview</span>
          </h1>
          <p className={styles.heroCopy}>
            {data.scoped
              ? "Your assigned vendor work only."
              : "Live triage of vendor exposure, evidence and follow-up work."}
          </p>
          {mayViewReports ? <MagneticReports /> : null}
        </div>
        <div className={styles.heroMetrics}>
          <Metric label="Vendors in scope" value={data.vendorCount} hint="Authorized by RLS" reduced={reduced} />
          <Metric label="Overdue assessments" value={data.overdueAssessments.length} hint="Past due date" reduced={reduced} tone="alert" />
          <Metric label="Overdue actions" value={data.overdueActions.length} hint="Open work past due" reduced={reduced} tone="alert" />
          <Metric label="Evidence needing attention" value={data.staleEvidence.length} hint="Stale or expired" reduced={reduced} />
        </div>
        <div className={styles.heroFoot}>
          <span>Role · {role.replaceAll("_", " ")}</span>
          <span>Data as of {new Date(data.generatedAt).toISOString().slice(11, 16)} UTC</span>
          <span className={styles.scrollCue} aria-hidden="true">Scroll to explore ↓</span>
        </div>
      </header>

      <PrioritySignals data={data} />

      <main className={styles.grid}>
        <RiskPosture data={data} reduced={reduced} />
        <VendorMatrix data={data} />
        <AnalyticsGrid data={data} />
        <QueueSection data={data} />
        <EvidenceSection data={data} />
        <ResilienceSection data={data} />
        <section className={styles.card} data-reveal>
          <div className={styles.cardHead}>
            <div>
              <p className={styles.eyebrow}>Horizon</p>
              <h2 className={styles.cardTitle}>Reassessments due</h2>
            </div>
            <span className={styles.count}>{data.reassessmentsDue.length}</span>
          </div>
          {data.reassessmentsDue.length === 0 ? (
            <p className={styles.muted}>Nothing due.</p>
          ) : (
            <ul className={styles.list}>
              {data.reassessmentsDue.map((vendor) => (
                <li key={vendor.id} className={styles.listRow}>
                  <Link href={`/vendors/${vendor.id}`}>{vendor.name}</Link>
                  <span className={styles.muted}>{formatDate(vendor.next_reassessment_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {!data.scoped ? <AuditSection data={data} /> : null}
      </main>

      <footer className={styles.footer}>
        All indicators derive from authorized Supabase records. Scores are decision aids, not certifications.
      </footer>
    </div>
  );
}
