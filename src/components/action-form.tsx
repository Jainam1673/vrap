"use client";

import { useActionState, type MouseEvent, type ReactNode } from "react";
import { initialActionState, type ActionState } from "@/lib/action-state";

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
    <form action={formAction} className="stack">
      {children}
      {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
      {state.message ? <p className="form-message" role="status">{state.message}</p> : null}
      <div>
        <button
          type="submit"
          disabled={pending}
          {...(confirm ? { onClick: (event: MouseEvent<HTMLButtonElement>) => { if (!window.confirm(confirm)) event.preventDefault(); } } : {})}
        >
          {pending ? "Working…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
