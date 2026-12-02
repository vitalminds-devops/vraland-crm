import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { UrlSortSelect } from "./url-sort-select";

const nav = vi.hoisted(() => ({ query: "sort=contact&dir=desc&page=3" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/contacts",
  useSearchParams: () => new URLSearchParams(nav.query),
}));

const options = [
  { value: "", label: "Newest first" },
  { value: "contact:asc", label: "Name A–Z" },
  { value: "contact:desc", label: "Name Z–A" },
];
const render = () =>
  renderToStaticMarkup(createElement(UrlSortSelect, { label: "Sort contacts", options }));

beforeEach(() => {
  nav.query = "sort=contact&dir=desc&page=3";
});

it("shows the order the URL asks for", () => {
  expect(render()).toMatch(/<option[^>]*value="contact:desc"[^>]*selected=""[^>]*>Name Z–A</);
});

it("falls back to the list's default order for an unknown or missing sort", () => {
  nav.query = "sort=unknown";
  expect(render()).toMatch(/<option[^>]*value=""[^>]*selected=""[^>]*>Newest first</);
  nav.query = "";
  expect(render()).toMatch(/<option[^>]*value=""[^>]*selected=""[^>]*>Newest first</);
});
