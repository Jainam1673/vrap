import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Topbar } from "@/components/system/topbar";
import { AppSidebar } from "@/components/app-sidebar";
import { requireSession } from "@/lib/auth/require";
import { signOut } from "@/app/actions/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

  return (
    <SidebarProvider>
      <AppSidebar displayName={session.displayName} role={session.role} signOut={signOut} />
      <SidebarInset>
        <Topbar role={session.role} />
        <div className="p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
