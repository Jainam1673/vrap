"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Network,
  ShieldAlert,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { can, type Role } from "@/lib/domain/authz";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/vendors", label: "Vendor register", icon: Building2 },
  { href: "/assessments", label: "Assessments", icon: ClipboardList },
  { href: "/services", label: "Business services", icon: Network },
  { href: "/actions", label: "Findings & actions", icon: ListChecks },
  { href: "/exceptions", label: "Exceptions", icon: ShieldAlert },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

export function AppSidebar({
  displayName,
  role,
  signOut,
}: {
  displayName: string;
  role: Role;
  signOut: () => Promise<void>;
}) {
  const pathname = usePathname();
  const mayViewInternal = can(role, "report.view");
  const visibleNav = NAV.filter((item) => item.href !== "/exceptions" && item.href !== "/reports" || mayViewInternal);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b px-4 py-3">
        <div className="flex items-center gap-2 font-semibold group-data-[collapsible=icon]:justify-center">
          <span className="grid size-7 place-items-center rounded-md bg-primary text-xs text-primary-foreground">VR</span>
          <span className="group-data-[collapsible=icon]:hidden">VRAP</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                      tooltip={item.label}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t px-2 py-3">
        <div className="px-2 pb-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          <div className="truncate font-medium text-foreground">{displayName}</div>
          <div className="capitalize">{role.replaceAll("_", " ")}</div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <form action={signOut}>
              <SidebarMenuButton type="submit" tooltip="Sign out">
                <LogOut />
                <span>Sign out</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
