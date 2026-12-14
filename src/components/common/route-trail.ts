const trail: string[] = [];

/** Bounded so a long session cannot grow the array without limit. */
const LIMIT = 50;

/** Records that `pathname` is now on screen. A repeat is not a new entry. */
export function noteVisit(pathname: string) {
  if (trail[trail.length - 1] === pathname) return;
  trail.push(pathname);
  if (trail.length > LIMIT) trail.shift();
}

export function previousVisit(pathname: string): string | null {
  for (let index = trail.length - 1; index >= 0; index -= 1) {
    if (trail[index] !== pathname) return trail[index];
  }
  return null;
}

/**
 * Whether "Back to X" should step back through history: only when X is the page just left, so it
 * keeps X's filters and scroll. Otherwise history could pass through other pages first, so the
 * button goes straight to X. A plain "Back" names no page and always follows history.
 */
export function backFollowsHistory(pathname: string, fallbackHref: string, label: string) {
  const previous = previousVisit(pathname);
  return previous !== null && (previous === fallbackHref.split("?")[0] || label === "Back");
}
