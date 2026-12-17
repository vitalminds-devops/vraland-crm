import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ComputationSheetPage from "../../../../app/(crm)/billing/[dealId]/computation/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/billing/deal/computation",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/permissions/authorization", () => ({ getAuthorizationContext: async () => ({}) }));
vi.mock("@/lib/permissions/policy", () => ({ canViewBilling: () => true }));
vi.mock("@/features/billing/queries/billing.queries", async () => {
  const { defaultSchedule } = await import("../lib/payment-schedule");
  const schedule = defaultSchedule({
    total: "2461000",
    reservationFee: "15000",
    monthlyAmortization: "11000",
    startOn: "2026-12-07",
    months: 30,
  });
  return {
    getDealBilling: async () => ({
      dealCode: "DEAL-1",
      title: "Unit 508",
      developmentName: "Fairfield Heights",
      propertyTitle: "Tower 1",
      reservationDiscount: "0",
      applicantDetails: { firstName: "Ana", lastName: "Santos" },
      lines: [
        {
          id: "unit-508",
          unitId: "508",
          unitLabel: "Unit 508",
          unitPrice: "2300000",
          miscellaneousFee: "161000",
          vatRate: "0",
        },
        {
          id: "parking-p12",
          parkingSlotId: "p12",
          parking: true,
          unitLabel: "Parking P12 · Tower 1",
          unitPrice: "350000",
          miscellaneousFee: "0",
          vatRate: "0",
        },
      ],
      sections: [
        { id: "unit-508", label: "Unit 508", discount: "0", schedule },
        { id: "parking-p12", label: "Parking P12", discount: "0", schedule },
      ],
    }),
  };
});
vi.mock("@/features/billing/queries/computation-sheet.queries", () => ({
  getSheetUnits: async (ids: string[]) =>
    ids.includes("508") ? [{ code: "508", property: "Tower 1", type: "2 BR", area: "32" }] : [],
}));

const render = async (line: string | string[] = "unit-508") =>
  renderToStaticMarkup(
    await ComputationSheetPage({
      params: Promise.resolve({ dealId: "deal" }),
      searchParams: Promise.resolve({ line }),
    }),
  );
const scheduleRows = (html: string) =>
  html.match(/<tbody>[\s\S]*?<\/tbody>/g)?.[1].match(/<tr>[\s\S]*?<\/tr>/g);

it("shows a saved 30-month term with Reservation and Balance outside the month count", async () => {
  const html = await render();
  const rows = scheduleRows(html);
  expect(rows).toHaveLength(32);
  expect(html).toContain("30 MONTHS DOWNPAYMENT");
  expect(html).not.toContain("31 MONTHS DOWNPAYMENT");
  expect(rows?.[0]).toContain("Reservation Deposit");
  expect(rows?.[30]).toContain("<td>30</td>");
  expect(rows?.[31]).toMatch(/<td>[0-9.]+ % Balance<\/td>/);
  expect(rows?.[31]).toContain("2,116,000.00");
  expect(html).toContain("2,461,000.00");
  // As the sales team's sheet: the downpayment line, the notes, the financing estimates, signatures.
  expect(html).toContain("% DOWNPAYMENT (Net of Selling");
  expect(html).toContain("ESTIMATED FINANCING AMORTIZATIONS:");
  expect(html).toContain("Pag-IBIG 15 years @ 4.5% assumed interest rate");
  expect(html).toContain("Buyer&#x27;s signature over printed name");
});

it("shows the parking slot beside the unit when they are merged", async () => {
  expect(await render("unit-508")).not.toContain("Parking No.:");
  const html = await render(["unit-508", "parking-p12"]);
  expect(html).toContain("<dt>Unit No.:</dt><dd>508</dd>");
  expect(html).toContain("<dt>Parking No.:</dt><dd>P12</dd>");
  expect(html).toContain("PARKING");
});

it("leaves out unit details and the unit price on a parking-only sheet", async () => {
  const html = await render("parking-p12");
  expect(html).toContain("<dt>Parking No.:</dt><dd>P12</dd>");
  for (const label of ["Unit No.:", "Unit type:", "Floor Area:", "UNIT PRICE"])
    expect(html).not.toContain(label);
  expect(html).toContain("<td colSpan=\"2\">PARKING</td>");
});

it("leaves out Less and the net price when there is no discount", async () => {
  const html = await render();
  expect(html).toContain("SELLING PRICE");
  expect(html).not.toContain("Less:");
  expect(html).not.toContain("NET SELLING PRICE AFTER DISCOUNT");
});
