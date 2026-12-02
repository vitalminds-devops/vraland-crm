import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ListRow, RowList } from "./list-row";

// RowList has no hooks, so it renders as a plain call; Vitest only runs .test.ts files.
const render = (props: Parameters<typeof ListRow>[0]) =>
  renderToStaticMarkup(RowList({ footer: "2 people", children: createElement(ListRow, props) }));

it("links the whole row only when it has somewhere to go", () => {
  const linked = render({ href: "/x", label: "Open X", title: "X" });
  expect(linked).toContain('aria-label="Open X"');
  expect(linked).toContain('href="/x"');
  const plain = render({ title: "Y" });
  expect(plain).not.toContain("href=");
  expect(plain).toContain("2 people");
});

it("drops empty details and greys a record the viewer can't see", () => {
  const html = render({
    title: "Outside your access",
    muted: true,
    meta: ["Sent Dec 1", false, null, "Delivered Dec 1"],
  });
  expect(html.match(/relative z-10 min-w-0/g)).toHaveLength(2);
  expect(html).toContain("text-muted-foreground");
});

it("shows details opened in place across the full row, and nothing when closed", () => {
  const open = render({ title: "Edited", children: "Price: 1 → 2" } as Parameters<
    typeof ListRow
  >[0]);
  expect(open).toContain("basis-full");
  expect(open).toContain("Price: 1 → 2");
  expect(render({ title: "Edited" })).not.toContain("basis-full");
});
