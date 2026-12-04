import { expect, it } from "vitest";

import { ownLevelFormats } from "./list-numbers";

it("numbers 3.03 as Word does, not 03.03", () => {
  const css = [
    'p.a::before { content: ""counter(docx-num-7-0, decimal)"."; }',
    'p.b::before { content: ""counter(docx-num-7-0, decimal-leading-zero)"."counter(docx-num-7-1, decimal-leading-zero)""; }',
  ].join("\n");
  const fixed = ownLevelFormats(css);
  expect(fixed).toContain(
    'counter(docx-num-7-0, decimal)"."counter(docx-num-7-1, decimal-leading-zero)',
  );
  // A list with nothing to fix is left as it was.
  const letters = 'p.c::before { content: ""counter(docx-num-6-0, lower-alpha)"."; }';
  expect(ownLevelFormats(letters)).toBe(letters);
});
