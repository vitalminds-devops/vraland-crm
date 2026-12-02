import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TablePagination } from "./table-pagination";

const render = (page: number, pages: number, total: number, pageSize = 10) =>
  renderToStaticMarkup(
    createElement(TablePagination, {
      page,
      pages,
      total,
      pageSize,
      onPageChange: () => {},
      onPageSizeChange: () => {},
    }),
  );

it("shows nothing when every record fits at the smallest page size", () => {
  expect(render(1, 1, 8)).toBe("");
  expect(render(1, 1, 0)).toBe("");
});

it("counts what is shown, and offers page size without page buttons on one page", () => {
  const html = render(1, 1, 12, 25);
  expect(html).toContain("Showing 1–12 of 12");
  expect(html).toContain("Rows per page");
  expect(html).not.toContain('aria-label="Pagination"');
});

it("groups the page buttons and marks the current page", () => {
  const html = render(2, 3, 23);
  expect(html).toContain("Showing 11–20 of 23");
  expect(html).toContain('aria-label="Pagination"');
  expect(html).toMatch(/aria-current="page"[^>]*>2</);
  expect(html).toContain("Page 2 of 3");
  // On the first page, first and previous can't be used; here both can.
  expect(render(1, 3, 23).match(/disabled=""/g)).toHaveLength(2);
  expect(html).not.toContain('disabled=""');
});
