"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export async function signIn(_state: ActionState, formData: FormData): Promise<ActionState> {
  let signedIn = false;
  try {
    if (!getSupabaseConfig()) throw new Error("Supabase is not configured. See .env.example.");
    const parsed = credentialsSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) return actionError(new Error("Enter a valid email address and password."));

    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return actionError(new Error("Sign-in failed. Check your credentials and account status."));
    signedIn = true;
  } catch (error) {
    return actionError(error);
  }
  // Outside try/catch so Next.js's redirect sentinel is never swallowed.
  if (signedIn) redirect("/dashboard");
  return actionSuccess("Signed in.");
}

export async function signOut(_formData?: FormData): Promise<void> {
  void _formData;
  const config = getSupabaseConfig();
  if (!config) redirect("/login");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
