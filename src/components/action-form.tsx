"use client";

import { useActionState, type MouseEvent, type ReactNode } from "react";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  confirm,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel?: string;
  confirm?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      {children}
      {state.error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      {state.message ? (
        <Alert role="status">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      <div>
        <Button
          type="submit"
          disabled={pending}
          {...(confirm ? { onClick: (event: MouseEvent<HTMLButtonElement>) => { if (!window.confirm(confirm)) event.preventDefault(); } } : {})}
        >
          {pending ? <><Spinner data-icon="inline-start" /> Working…</> : submitLabel}
        </Button>
      </div>
    </form>
  );
}
