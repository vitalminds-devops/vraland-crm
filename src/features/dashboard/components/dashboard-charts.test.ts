import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SalesByMonth } from "./dashboard-charts";

const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May"];

it("totals won behind and forecast ahead, and marks this month", () => {
  const html = renderToStaticMarkup(
    createElement(SalesByMonth, {
      data: months.map((month, index) => ({
        month: `${month} 26`,
        closedSales: index === 4 ? 100_100_000 : 0,
        paid: 0,
        // Forecast before this month is history, not counted.
        forecast: index === 2 ? 9_000_000 : index === 7 ? 2_000_000 : 0,
      })),
      currency: "PHP",
    }),
  );
  const text = html.replace(/<[^>]+>/g, " ");
  expect(text).toContain("Won · last 6 months");
  expect(text).toContain("₱100.1M");
  expect(text).toContain("₱2M");
  expect(html).toContain('aria-label="Nov 26: won ₱100.1M"');
  expect(html).toContain('aria-label="Sep 26: none"');
  expect(html).toMatch(/font-semibold text-foreground">.*?>Dec</);
});

it("says when there are no sales instead of an empty scale", () => {
  const data = [
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
  ].map((month) => ({ month, closedSales: 0, paid: 0, forecast: 0 }));
  const html = renderToStaticMarkup(createElement(SalesByMonth, { data, currency: "PHP" }));
  expect(html).toContain("No sales won or forecast yet.");
  expect(html).not.toContain("₱0.5");
});
