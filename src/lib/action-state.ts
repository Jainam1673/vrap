export type ActionState = {
  ok: boolean;
  error: string | null;
  message?: string;
};

export const initialActionState: ActionState = { ok: false, error: null };

export function actionError(error: unknown): ActionState {
  return {
    ok: false,
    error: error instanceof Error ? error.message : "The request could not be completed.",
  };
}

export function actionSuccess(message: string): ActionState {
  return { ok: true, error: null, message };
}
