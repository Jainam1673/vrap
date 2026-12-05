"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  vendors: "Vendor register",
  assessments: "Assessments",
  services: "Business services",
  actions: "Findings & actions",
  exceptions: "Exceptions",
  reports: "Reports",
};

export function Topbar({ role }: { role: string }) {
  const pathname = usePathname();
  const segment = pathname.split("/").filter(Boolean)[0] ?? "dashboard";
  const label = LABELS[segment] ?? "Workspace";

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-4 border-b border-[#dfe5f6] bg-[linear-gradient(90deg,#f7f9ff,#ffffff)] px-4 backdrop-blur">
      <SidebarTrigger />
      <Separator orientation="vertical" className="h-5" />
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
        <Link href="/dashboard" className="text-muted-foreground underline-offset-4 hover:underline">VRAP</Link>
        <span className="text-muted-foreground">/</span>
        <span className="font-medium text-foreground">{label}</span>
      </nav>
      <div className="ml-auto flex items-center gap-3">
        <Badge variant="outline" className="hidden sm:inline-flex">Academic MVP · synthetic data</Badge>
        <Badge variant="secondary" className="capitalize">{role.replaceAll("_", " ")}</Badge>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,#6f8cff,#a8b9ff_55%,#ff7a59)]" />
    </header>
  );
}
