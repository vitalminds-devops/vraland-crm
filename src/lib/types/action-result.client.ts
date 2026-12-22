import type { ActionResult, ValidationDetails } from "./action-result";
import { focusFirstInvalid } from "@/lib/utils/focus-invalid";

export function fieldErrorsOf(result: ActionResult<unknown>): Record<string, string[]> {
  return validationDetails(result)?.fieldErrors ?? {};
}

export function detailsOf<D>(result: ActionResult<unknown>): D | undefined {
  if (result.success) return undefined;
  return result.error.details as D | undefined;
}

function validationDetails(result: ActionResult<unknown>): ValidationDetails | undefined {
  if (result.success) return undefined;
  const details = result.error.details;
  if (!details || typeof details !== "object") return undefined;
  const candidate = details as Partial<ValidationDetails>;
  if (!candidate.fieldErrors && !candidate.formErrors) return undefined;
  return {
    formErrors: candidate.formErrors ?? [],
    fieldErrors: candidate.fieldErrors ?? {},
  };
}

type SetFieldError<F extends string> = (
  name: F,
  error: { type: string; message: string },
  options?: { shouldFocus: boolean },
) => void;

/**
 * Shows a server action's field errors on a react-hook-form form and moves to the first one.
 * Returns how many fields were marked.
 */
export function applyFieldErrors<F extends string>(
  result: ActionResult<unknown>,
  setError: SetFieldError<F>,
): number {
  return markFieldErrors(fieldErrorsOf(result), setError);
}

/** Same as `applyFieldErrors`, for actions that return a bare field -> messages map. */
export function markFieldErrors<F extends string>(
  fieldErrors: Record<string, string[]>,
  setError: SetFieldError<F>,
): number {
  const entries = Object.entries(fieldErrors).filter(([, messages]) => messages[0]);
  entries.forEach(([field, messages], index) =>
    setError(field as F, { type: "server", message: messages[0]! }, { shouldFocus: index === 0 }),
  );
  // The marks render on the next frame; then centre the first one (clear of sticky bars).
  if (entries.length && typeof requestAnimationFrame === "function")
    requestAnimationFrame(() => focusFirstInvalid(document));
  return entries.length;
}
