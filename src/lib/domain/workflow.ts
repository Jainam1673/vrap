/**
 * Pure workflow/completeness helpers shared by server actions and the UI.
 * Transitions are enforced again on the server and by database constraints;
 * these helpers make the rules explicit and testable.
 */

export type AssessmentStatus = "draft" | "vendor_complete" | "in_review" | "decision";

export const ALLOWED_TRANSITIONS: Readonly<Record<AssessmentStatus, readonly AssessmentStatus[]>> = {
  draft: ["vendor_complete"],
  vendor_complete: ["in_review", "draft"],
  in_review: ["decision", "draft"],
  decision: [],
};

export function canTransition(from: AssessmentStatus, to: AssessmentStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export type CompletenessInput = {
  questionId: string;
  prompt: string;
  answer: string | null;
};

export function assessmentCompleteness(items: CompletenessInput[]) {
  const missing = items.filter((item) => item.answer === null).map((item) => item.prompt);
  return {
    total: items.length,
    answered: items.length - missing.length,
    missing,
    complete: items.length > 0 && missing.length === 0,
  };
}
