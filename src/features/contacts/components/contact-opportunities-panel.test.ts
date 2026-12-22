import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ContactOpportunitiesPanel } from "./contact-opportunities-panel";

it("lists each opportunity with its place, units and stage, lost ones by outcome", () => {
  const html = renderToStaticMarkup(
    createElement(ContactOpportunitiesPanel, {
      opportunities: [
        {
          id: "a",
          code: "OPP-1",
          stage: "Reservation",
          kind: "open",
          position: 3,
          development: "Fairfield Heights",
          property: "Tower2",
          units: "Unit 5C · Tower2 + Slot 106",
        },
        {
          id: "b",
          code: "OPP-2",
          stage: "Closed - Lost",
          kind: "lost",
          position: 9,
          development: null,
          property: null,
          units: null,
        },
      ],
    }),
  ).replace(/<[^>]+>/g, " ");
  expect(html).toContain("OPP-1  · Fairfield Heights, Tower2");
  // The place is on the line above, so the units drop it.
  expect(html).toContain("Unit 5C + Slot 106");
  expect(html).toContain("Reservation");
  expect(html).toContain("No units yet");
  expect(html).toContain("Lost");
});
