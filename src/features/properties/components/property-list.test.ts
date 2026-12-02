import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PropertyList, type PropertyListRow } from "./property-list";

const row: PropertyListRow = {
  id: "p1",
  code: "PROP-0002",
  title: "Tower 2",
  type: "condominium",
  status: "active",
  city: "Lemery",
  province: "Batangas",
  developmentName: "Fairfield Heights",
  granted: { visible: 116, available: 111, floors: 12 },
  canEdit: false,
  canManageUnits: false,
};
const render = (rows: PropertyListRow[], canOpenAccess = false) =>
  renderToStaticMarkup(createElement(PropertyList, { rows, canOpenAccess }));
const text = (html: string) => html.replace(/<[^>]+>/g, "");

it("shows units free out of the units the user can see, the floors, and Access", () => {
  const html = render([row], true);
  expect(text(html)).toContain("111 of 116 units free");
  expect(html).toContain('aria-valuenow="111"');
  expect(text(html)).toContain("Access");
  expect(text(html)).toContain("12 floors");
  expect(text(html)).toContain("Fairfield Heights");
  expect(html).toContain('href="/properties/p1/access"');
});

it("offers Add only to someone who can add units", () => {
  const empty = { ...row, granted: { visible: 0, available: 0, floors: 0 } };
  expect(text(render([empty]))).toContain("No units yet");
  expect(text(render([empty]))).not.toContain("Add");
  expect(render([empty])).not.toContain(">Open");
  expect(text(render([{ ...empty, canManageUnits: true }]))).toContain("No units yetAdd");
});
