import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { InfoCard } from "./info-card";

it("lists known fields in rows, missing ones as chips, and a group with nothing as None yet", () => {
  const html = renderToStaticMarkup(
    createElement(InfoCard, {
      title: "Contact details",
      editHref: "/contacts/c/edit",
      groups: [
        {
          heading: "Personal",
          fields: [
            { label: "Civil status", value: "Married" },
            { label: "Gender", value: null },
          ],
        },
        { heading: "Contact", fields: [{ label: "Phone", value: "" }] },
      ],
    }),
  ).replace(/<[^>]+>/g, " ");
  expect(html).toContain("Civil status");
  expect(html).toContain("Married");
  expect(html).toContain("Missing:");
  expect(html).toContain("+ Gender");
  expect(html).toContain("None yet");
  expect(html).toContain("+ Phone");
  expect(html).toContain("Edit");
});
