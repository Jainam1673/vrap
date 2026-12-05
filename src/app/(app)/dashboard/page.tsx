import { getDashboardData, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { DashboardExperience } from "@/components/dashboard/dashboard-experience";
import { ErrorPanel } from "@/components/system";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  if (!isConfigured()) {
    return <ErrorPanel error="Supabase is not configured." />;
  }

  let data;
  try {
    data = await getDashboardData(session.role);
  } catch (error) {
    return <ErrorPanel error={error} />;
  }

  return <DashboardExperience data={data} role={session.role} />;
}
