import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { ErrorPanel } from "@/components/system";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";

export default async function LoginPage() {
  const user = await getAuthenticatedUser().catch(() => null);
  if (user) redirect("/dashboard");

  return (
    <main className="relative flex min-h-svh w-full items-center justify-center overflow-hidden bg-[#f7f9ff] p-4 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 -top-40 size-96 rounded-full opacity-60 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(111,140,255,0.32), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -right-40 size-96 rounded-full opacity-50 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(255,122,89,0.22), transparent 70%)" }}
      />

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-lg border border-[#dfe5f6] bg-[#ffffff] shadow-[0_30px_80px_-30px_rgba(15,23,42,0.35)] md:grid-cols-2">
        <section className="relative isolate flex min-h-72 flex-col justify-between gap-10 overflow-hidden bg-[#0b1226] p-8 text-white sm:p-10 animate-in fade-in slide-in-from-left-4 duration-500 motion-reduce:animate-none">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 opacity-[0.12]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.18) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <div
            aria-hidden
            className="absolute -right-24 -top-24 -z-10 size-72 rounded-full"
            style={{ background: "radial-gradient(circle, rgba(111,140,255,0.45), transparent 68%)" }}
          />
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-[3px]"
            style={{ background: "linear-gradient(90deg, #6f8cff, #a8b9ff 60%, #ff7a59)" }}
          />

          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid size-10 place-items-center rounded-sm text-sm font-bold text-white"
                style={{ background: "linear-gradient(135deg, #6f8cff, #ff7a59)" }}
              >
                VR
              </span>
              <div>
                <p className="text-lg font-semibold tracking-tight">VRAP</p>
                <p className="text-xs text-[#b8c5f7]">Vendor Risk Assessment Portal</p>
              </div>
            </div>
            <div className="max-w-sm">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8fa8ff]">Assurance, made traceable</p>
              <p className="mt-3 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                Know the risk. <span className="text-[#ff9b82]">Show your reasoning.</span>
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#c6d0f5]">
                Assessments, evidence and human decisions stay connected — from vendor intake through approval and reassessment.
              </p>
            </div>
          </div>

          <p className="text-xs text-[#b8c5f7]">
            Academic prototype • Fictional records only • Role-based access enforced
          </p>
        </section>

        <section className="flex flex-col justify-center gap-6 p-8 sm:p-10 animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">Academic prototype with fictional records only.</p>
          </div>
          <Card className="border-[#dfe5f6] shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Sign in to VRAP</CardTitle>
              <CardDescription>Use the development account assigned to your role.</CardDescription>
            </CardHeader>
            <CardContent>
              {getSupabaseConfig() ? (
                <LoginForm />
              ) : (
                <ErrorPanel error="NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set." />
              )}
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            Supabase Auth sessions • Role-based access • Audited decisions
          </p>
        </section>
      </div>
    </main>
  );
}
