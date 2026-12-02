import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ListToolbar } from "./list-toolbar";

vi.mock("next/navigation", () => ({ usePathname: () => "/properties" }));

it("puts search, drop-downs and chips on one line, keeping chip filters on search", () => {
  const html = renderToStaticMarkup(
    createElement(ListToolbar, {
      search: { value: "tower", label: "Search properties", placeholder: "Search by name" },
      keep: { type: "condominium", empty: undefined },
      selects: [
        {
          name: "status",
          label: "Status",
          value: "active",
          allLabel: "All statuses",
          options: [{ value: "active", label: "Active" }],
        },
      ],
      chips: createElement("nav", null, "All types 3"),
    }),
  );
  expect(html).toContain('aria-label="Search properties"');
  expect(html).toContain('value="tower"');
  expect(html).toContain('type="hidden" name="type" value="condominium"');
  expect(html).not.toContain('name="empty"');
  expect(html).toContain("All statuses");
  expect(html).toContain("w-36");
  expect(html).toContain("All types 3");
});
