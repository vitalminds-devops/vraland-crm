import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { FigureTable } from "./figure-table";

it("shows a dash for a missing amount and leaves a blank cell blank", () => {
  const html = renderToStaticMarkup(
    createElement(FigureTable, {
      label: "Bill",
      columns: ["Price", "VAT"],
      rows: [
        { key: "unit", label: "Unit 2C", values: ["₱1,800,000.00", null] },
        { key: "discount", label: "Reservation discount", values: ["−₱10,000.00", undefined] },
      ],
    }),
  );
  expect(html.match(/role="columnheader"/g)).toHaveLength(3);
  // The unit's VAT is a dash; the discount has no VAT cell content at all.
  expect(html.match(/>—</g)).toHaveLength(1);
  // Each value is named by its column for when the columns stack.
  expect(html).toContain(">Price</span>");
});
