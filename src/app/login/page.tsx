import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { ErrorState, Panel } from "@/components/ui";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";

export default async function LoginPage() {
  const user = await getAuthenticatedUser().catch(() => null);
  if (user) redirect("/dashboard");

  if (!getSupabaseConfig()) {
    return (
      <main className="main" style={{ maxWidth: 640 }}>
        <h1>Sign in</h1>
        <ErrorState error="NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set." />
      </main>
    );
  }

  return (
    <main className="main" style={{ maxWidth: 640 }}>
      <h1>VRAP</h1>
      <p className="muted">Vendor Risk Assessment Portal — academic prototype with fictional records only.</p>
      <Panel title="Sign in to your workspace">
        <LoginForm />
      </Panel>
    </main>
  );
}
