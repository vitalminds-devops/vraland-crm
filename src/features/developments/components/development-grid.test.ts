import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DevelopmentGrid } from "./development-grid";

it.each([{ propertyNames: [] }, { propertyNames: ["Tower 1"] }])(
  "offers a view action to viewers with visible properties %j",
  ({ propertyNames }) => {
    const html = renderToStaticMarkup(
      createElement(DevelopmentGrid, {
        canUpdate: false,
        rows: [
          {
            id: "development",
            name: "Fairfield Heights",
            code: "DEV-1",
            status: "planning",
            city: null,
            province: null,
            propertyNames,
            unitCount: 3,
          },
        ],
      }),
    );
    const text = html.replace(/<[^>]+>/g, "");
    expect(text).toContain("Properties");
    expect(text).toContain(propertyNames.length ? "Tower 1" : "No properties yet");
    expect(text).toContain("3 units");
    expect(text).toContain("Planning · 1 of 4");
    expect(html).toContain('aria-valuenow="1"');
    expect(html).toContain('aria-label="View properties in Fairfield Heights"');
    expect(html).toContain('href="/developments/development"');
    expect(html).not.toContain("Add property");
    expect(html).not.toContain("Add units");
    expect(html).not.toContain('href="/developments/development/edit"');
  },
);

it.each([false, true])("explains an empty list with filters %s", (hasFilters) => {
  const html = renderToStaticMarkup(
    createElement(DevelopmentGrid, { canUpdate: false, rows: [], hasFilters }),
  );
  expect(html).toContain(hasFilters ? "No matching developments" : "No developments yet");
  expect(html).toContain(hasFilters ? "clear the filters" : "once added");
});
