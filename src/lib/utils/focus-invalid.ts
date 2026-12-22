/** Fields the UI marks as wrong: an `aria-invalid` control or a `FormField` with an error. */
export const INVALID_SELECTOR = '[aria-invalid="true"],[data-invalid]';

const FOCUSABLE = "input:not([type=hidden]),select,textarea,button,[tabindex]";

/** Invalid fields in DOM order, one per field (a control inside a marked field is not counted twice). */
export function invalidFields(root: ParentNode): HTMLElement[] {
  const all = [...root.querySelectorAll<HTMLElement>(INVALID_SELECTOR)].filter(
    (el) => !el.closest("[hidden],[inert]"),
  );
  return all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
}

/** Scrolls the first invalid field to the middle of the screen (clear of sticky bars) and focuses it. */
export function focusFirstInvalid(
  root: ParentNode,
  fields = invalidFields(root),
): HTMLElement | null {
  const first = fields[0];
  if (!first) return null;
  const target = first.matches(FOCUSABLE) ? first : first.querySelector<HTMLElement>(FOCUSABLE);
  first.scrollIntoView?.({ block: "center", behavior: "smooth" });
  (target ?? first).focus({ preventScroll: true });
  return first;
}

export function checkFieldsMessage(count: number): string {
  return count === 1 ? "Check 1 field" : `Check ${count} fields`;
}
