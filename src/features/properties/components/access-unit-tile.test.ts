import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AccessUnitTile } from "./access-unit-tile";

const tile = (props: Partial<Parameters<typeof AccessUnitTile>[0]>) =>
  renderToStaticMarkup(
    createElement(AccessUnitTile, {
      code: "1G",
      status: "available",
      selected: false,
      heldBack: false,
      disabled: false,
      onToggle: () => {},
      selectionLabel: "Give 1G",
      ...props,
    }),
  );

it("shows the code, the status and a photo button apart from the tick", () => {
  const html = tile({ selected: true, onPreview: () => {} });
  expect(html).toContain('role="checkbox" aria-checked="true" aria-label="Give 1G"');
  expect(html).toContain('aria-label="Preview 1G photo"');
  expect(html).toContain("Available");
  expect(tile({ heldBack: true })).toContain("Held back");
});

it.each(["sold", "deposit_paid", "inactive"])(
  "blocks giving a %s unit but lets it be taken away",
  (status) => {
    expect(tile({ status })).toContain('disabled=""');
    expect(tile({ status, selected: true })).not.toContain('disabled=""');
  },
);
