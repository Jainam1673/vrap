"use client";

import { ActionForm } from "@/components/action-form";
import { signIn } from "@/app/actions/auth";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  return (
    <ActionForm action={signIn} submitLabel="Sign in">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">Email address</FieldLabel>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
      </FieldGroup>
      <FieldDescription>
        Accounts are created in Supabase Auth for this development project. The old demo persona picker is no longer used as an access control.
      </FieldDescription>
    </ActionForm>
  );
}
