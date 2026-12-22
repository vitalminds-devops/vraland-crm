import { describe, expect, it, vi } from "vitest";

import { checkFieldsMessage, focusFirstInvalid, invalidFields } from "./focus-invalid";

// Minimal stand-in for DOM elements: the test env has no DOM.
type Fake = HTMLElement & { id: string; kids: Fake[]; parent?: Fake; control: boolean };
function el(id: string, control = true, kids: Fake[] = [], hidden = false): Fake {
  const node = {
    id,
    kids,
    control,
    contains: (other: Fake): boolean => other === node || kids.some((k) => k.contains(other)),
    closest: () => (hidden ? node : null),
    matches: () => control,
    querySelector: () => kids.find((k) => k.control) ?? null,
    focus: vi.fn(),
    scrollIntoView: vi.fn(),
  } as unknown as Fake;
  return node;
}
const root = (...marked: Fake[]) => ({ querySelectorAll: () => marked }) as unknown as ParentNode;

describe("focusFirstInvalid", () => {
  it("scrolls to and focuses the first invalid field in DOM order", () => {
    const b = el("b");
    const c = el("c");
    expect(focusFirstInvalid(root(b, c))).toBe(b);
    expect(b.scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "smooth" });
    expect(b.focus).toHaveBeenCalled();
    expect(c.focus).not.toHaveBeenCalled();
  });

  it("focuses the control inside a marked FormField", () => {
    const input = el("name");
    const label = el("label", false, [input]);
    focusFirstInvalid(root(label));
    expect(input.focus).toHaveBeenCalled();
  });

  it("returns null when nothing is invalid", () => {
    expect(focusFirstInvalid(root())).toBeNull();
  });
});

describe("invalidFields", () => {
  it("counts a marked field and its own invalid control once, and skips hidden ones", () => {
    const inner = el("inner");
    const label = el("label", false, [inner]);
    const other = el("other");
    const hidden = el("hidden", true, [], true);
    expect(invalidFields(root(label, inner, other, hidden)).map((f) => f.id)).toEqual([
      "label",
      "other",
    ]);
  });

  it("words the summary", () => {
    expect(checkFieldsMessage(1)).toBe("Check 1 field");
    expect(checkFieldsMessage(2)).toBe("Check 2 fields");
  });
});
