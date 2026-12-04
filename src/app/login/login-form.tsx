"use client";

import { ActionForm } from "@/components/action-form";
import { signIn } from "@/app/actions/auth";

export function LoginForm() {
  return (
    <ActionForm action={signIn} submitLabel="Sign in" confirm={undefined}>
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required />

      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required />

      <p className="muted">
        Accounts are created in Supabase Auth for this development project. The old demo persona picker is no longer used as an access control.
      </p>
    </ActionForm>
  );
}
