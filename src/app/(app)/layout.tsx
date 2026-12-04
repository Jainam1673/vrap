import Link from "next/link";
import { requireSession } from "@/lib/auth/require";
import { signOut } from "@/app/actions/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/vendors", label: "Vendor register" },
  { href: "/assessments", label: "Assessments" },
  { href: "/services", label: "Business services" },
  { href: "/actions", label: "Findings & actions" },
  { href: "/exceptions", label: "Exceptions" },
  { href: "/reports", label: "Reports" },
  { href: "/status", label: "Project status" },
];

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">VRAP</div>
        <nav aria-label="Main navigation">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href}>{item.label}</Link>
          ))}
        </nav>
        <div className="role">
          <div>{session.displayName}</div>
          <div>{session.role.replaceAll("_", " ")}</div>
          <form action={signOut} style={{ marginTop: ".6rem" }}>
            <button type="submit" className="secondary">Sign out</button>
          </form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
