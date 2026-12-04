import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { ErrorState } from "@/components/ui";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";

export default async function LoginPage() {
  const user = await getAuthenticatedUser().catch(() => null);
  if (user) redirect("/dashboard");

  return (
    <main className="flex min-h-svh w-full items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">VRAP</h1>
          <p className="text-sm text-muted-foreground">Vendor Risk Assessment Portal</p>
        </div>
        <Card>
          <CardHeader className="text-center">
            <CardTitle>Sign in</CardTitle>
            <CardDescription>Academic prototype with fictional records only.</CardDescription>
          </CardHeader>
          <CardContent>
            {getSupabaseConfig() ? (
              <LoginForm />
            ) : (
              <ErrorState error="NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set." />
            )}
          </CardContent>
        </Card>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Supabase Auth sessions • Role-based access • Audited decisions
        </p>
      </div>
    </main>
  );
}
