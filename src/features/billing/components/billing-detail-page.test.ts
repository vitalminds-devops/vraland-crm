import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import DealBillingPage from "../../../../app/(crm)/billing/[dealId]/page";
import { billApplicantSchema } from "../schemas/bill-applicant.schema";

const fixture = vi.hoisted(() => ({
  saved: false,
  canManage: true,
  assigned: true,
  parkingOnly: false,
  canChangeUnits: true,
  canViewDeals: true,
  ctsReady: true,
  dealStatus: "open",
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/permissions/authorization", () => ({ getAuthorizationContext: async () => ({}) }));
vi.mock("@/lib/permissions/policy", () => ({
  canViewBilling: () => true,
  hasPermission: (_context: unknown, permission: string) =>
    permission === "deals.view" ? fixture.canViewDeals : fixture.canChangeUnits,
}));
vi.mock("@/features/contacts/queries/requirement.queries", () => ({
  listContactRequirements: async () => [
    { id: "r1", documentType: "valid_id", label: "Valid government-issued ID", documentId: "doc" },
    { id: "r2", documentType: "proof_of_billing", label: "Proof of billing", documentId: null },
    { id: "r3", documentType: "contract_to_sell", label: "Contract to sell", documentId: null },
  ],
}));
vi.mock("@/features/billing/queries/bill-history.queries", () => ({
  listBillHistory: async () => [
    {
      id: 1,
      action: "update",
      what: "Bill",
      name: null,
      changed: ["Reservation discount"],
      at: new Date("2026-12-20T02:00:00Z"),
      by: "Ana Santos",
    },
  ],
}));
vi.mock("@/features/billing/queries/signed-cts.queries", () => ({
  getSignedCtsLines: async () => [{ id: "line-2A", label: "2BR – 2A", documentId: null }],
}));
vi.mock("@/features/billing/components/signed-cts-upload", () => ({
  SignedCtsUpload: () => createElement("button", null, "Upload"),
}));
vi.mock("@/features/deals/queries/deal-cts.queries", () => ({
  getDealCtsHeader: async () =>
    fixture.ctsReady ? { lines: [{ id: "line-2A" }, { id: "line-p30" }] } : null,
}));
vi.mock("@/features/deals/components/opportunity-units", () => ({
  ChangeUnitsButton: () => createElement("button", null, "Add or change unit"),
}));
vi.mock("@/features/billing/actions/billing.actions", () => ({ saveBill: vi.fn() }));
vi.mock("@/features/receipts/actions/receipt-void.actions", () => ({ voidReceipt: vi.fn() }));
vi.mock("@/features/billing/actions/payment-schedule.actions", () => ({
  savePaymentSchedule: vi.fn(),
}));
vi.mock("@/features/billing/actions/payment-assignment.actions", () => ({
  assignPayment: vi.fn(),
}));
vi.mock("@/components/common/back-button", () => ({
  BackButton: () => createElement("a", { href: "/billing" }, "Back to billing"),
}));
vi.mock("@/features/billing/components/payment-dialogs", () => ({
  Modal: () => null,
  RecordPaymentButton: () => createElement("button", null, "Record payment"),
  RemovePaymentButton: () => createElement("button", null, "Remove payment"),
}));
// Menu items render only when opened, so the mock shows the CTS link the menu is given.
vi.mock("@/features/billing/components/bill-documents-menu", () => ({
  BillDocumentsMenu: ({ ctsHref }: { ctsHref?: string }) =>
    createElement(
      "span",
      null,
      "Documents",
      ctsHref && createElement("a", { href: ctsHref }, "CTS"),
    ),
}));
vi.mock("@/features/billing/queries/billing.queries", () => ({
  getDealBilling: async () => ({
    dealId: "deal",
    contactId: "contact",
    dealCode: "DEAL-422BF615",
    title: "John Doe opportunity",
    stageName: "Opportunity",
    dealStatus: fixture.dealStatus,
    brokerFirstName: "John",
    brokerLastName: "Doe",
    developmentName: "Fairfield Heights",
    reservationFee: "10655",
    parkingAmount: fixture.parkingOnly ? "350000" : "0",
    monthlyAmortization: "15660655",
    reservationDiscount: "0",
    notes: null,
    paid: fixture.saved ? "1250000" : "0",
    total: fixture.saved ? "10000000" : null,
    status: fixture.saved ? "partial" : "unbilled",
    billId: fixture.saved ? "bill" : null,
    canManage: fixture.canManage,
    waitingReceipts: [],
    lines: fixture.parkingOnly
      ? [
          {
            id: "line-p30",
            parkingSlotId: "p30",
            parking: true,
            unitLabel: "Parking P30 · Tower 1",
            unitPrice: "350000",
            miscellaneousFee: "0",
          },
        ]
      : ["2A", "2C", "2B", "2D", "2E"].map((unit) => ({
          id: fixture.saved ? `line-${unit}` : undefined,
          unitLabel: `Unit ${unit} · Tower 1 · Fairfield Heights`,
          unitPrice: "2000000",
          miscellaneousFee: "0",
        })),
    // Each unit has its own schedule and payments once the bill is saved.
    sections: fixture.saved
      ? ["2A", "2C", "2B", "2D", "2E"].map((unit, index) => ({
          id: `line-${unit}`,
          label: `Unit ${unit} · Tower 1 · Fairfield Heights`,
          parking: false,
          total: "2000000",
          paid: index === 0 && fixture.assigned ? "1250000" : "0",
          discount: "0",
          reservationFee: null,
          // The first unit pays 11,000 a month and the rest 2,500.
          monthlyAmortization: index === 0 ? "11000" : "2500",
          schedule: [
            { label: "Reservation", dueOn: "2026-11-17", amount: "1250000" },
            {
              label: "Month 1",
              dueOn: "2026-11-30",
              amount: index === 0 ? "11000" : "2500",
            },
          ],
          suggested: [],
          saved: true,
        }))
      : [],
    applicantAsOf: "2026-11-18",
    applicantDetails: billApplicantSchema.parse({
      lastName: "DOE",
      firstName: "JOHN",
      completeAddress: "Liboron, Catigbian, Bohol, 6343, Philippines",
    }),
    payments: fixture.saved
      ? [
          {
            id: "payment",
            billItemId: fixture.assigned ? (fixture.parkingOnly ? "line-p30" : "line-2A") : null,
            amount: "1250000",
            classification: "reservation",
            method: "bank_transfer",
            referenceNo: "INV-2026-001",
            paidOn: "2026-11-17",
            notes: null,
          },
        ]
      : [],
  }),
}));
beforeEach(() => {
  fixture.saved = false;
  fixture.canManage = true;
  fixture.assigned = true;
  fixture.parkingOnly = false;
  fixture.canChangeUnits = true;
  fixture.canViewDeals = true;
  fixture.ctsReady = true;
  fixture.dealStatus = "open";
});
async function render(tab?: string) {
  return renderToStaticMarkup(
    await DealBillingPage({
      params: Promise.resolve({ dealId: "deal" }),
      searchParams: Promise.resolve({ tab }),
    }),
  );
}

it("puts per-unit prices and fees before expandable applicant details on bill creation", async () => {
  expect(await render("payments")).toContain("Save the bill first.");
  const html = await render("bill");
  expect(html.indexOf("Bill items")).toBeLessThan(html.indexOf("Review applicant details"));
  // One label per line; each line names its kind.
  expect(html.match(/Miscellaneous fee \(₱\)/g)).toHaveLength(5);
  expect(html).toContain(">Unit</span>");
  expect(html).toContain("Quoted terms");
  expect(html).not.toContain("Parking fee");
  // Quoted terms is a table: each item's price, reservation and monthly amount.
  expect(html).toContain('aria-label="Quoted terms"');
  expect(html).toMatch(/role="columnheader"[^>]*>Monthly</);
  expect(html).toContain('value="DOE"');
  expect(html).toMatch(/<details[^>]*><summary/);
  expect(html).not.toMatch(/<details[^>]*\bopen/);
  expect(html).toContain("Save bill");
  expect(html).not.toContain("Print bill");
  expect(html).not.toContain("Total net selling price");
});

it("shows saved totals, payment history and edit controls without a create form", async () => {
  fixture.saved = true;
  const html = await render();
  expect(await render("bill")).toContain("Edit bill");
  const payments = await render("payments");
  expect(payments).toContain("Invoice no. INV-2026-001");
  expect(payments).toContain("Unit 2A · Tower 1");
  const schedule = await render("schedule");
  for (const text of ["₱1,250,000.00", "Edit schedule", "Overdue"])
    expect(schedule).toContain(text);
  for (const text of [
    "Balance due",
    // Print bill and the other documents sit in the Documents menu.
    "Documents",
    "VRA Land Inc.",
    "Billing statement",
    "Payment history",
    "Remaining balance",
    "₱8,750,000.00",
    "Record payment",
  ])
    expect(html).toContain(text);
  expect(await render("bill")).not.toContain("Create bill");
  expect(await render("bill")).not.toContain("Save bill");
  expect(html).toContain('alt="VRA Land logo"');
  expect(html).toContain('src="/images/vra_logo.png"');
  expect(html).toContain('aria-label="Printable billing statement"');
});

it("lets billing viewers print the branded statement without editing controls", async () => {
  fixture.saved = true;
  fixture.canManage = false;
  const html = await render();
  expect(html).toContain("Documents");
  expect(html).toContain("Billing statement");
  expect(html).toContain("INV-2026-001");
  expect(await render("bill")).not.toContain("Edit bill");
  expect(await render("schedule")).not.toContain("Edit schedule");
  expect(html).not.toContain("Record payment");
});

it("keeps bill creation hidden from viewers", async () => {
  fixture.canManage = false;
  const html = await render("bill");
  expect(html).toContain("No bill yet.");
  expect(html).not.toContain("Save bill");
  expect(html).not.toContain("Create bill");
});

it("shows a payment from before units were billed apart as Not assigned, to assign it", async () => {
  fixture.saved = true;
  fixture.assigned = false;
  const html = await render("payments");
  expect(html).toContain("Not assigned");
  expect(html).toContain("Assign to unit");
  // Not assigned to a line: the CTS opens on its first line, to pick there.
  expect(html).not.toContain('href="/deals/deal/cts?line=');
  expect(html).toContain('href="/deals/deal/cts"');
});

it("opens the CTS from the header on the latest payment's unit or parking", async () => {
  fixture.saved = true;
  expect(await render()).toContain('href="/deals/deal/cts?line=line-2A"');
  fixture.parkingOnly = true;
  const html = await render();
  expect(html).toContain('href="/deals/deal/cts?line=line-p30"');
  expect(html).not.toContain('href="/deals/deal/cts?line=line-2A"');
});

it("hides payment CTS generation when unavailable or without deal access", async () => {
  fixture.saved = true;
  fixture.ctsReady = false;
  expect(await render()).not.toContain('href="/deals/deal/cts');
  fixture.ctsReady = true;
  fixture.canViewDeals = false;
  expect(await render()).not.toContain('href="/deals/deal/cts');
});

it("names a parking-only bill Parking and prints no Units ₱0.00", async () => {
  fixture.saved = true;
  fixture.parkingOnly = true;
  const html = await render();
  expect(html).not.toContain("<dt>Units</dt>");
  expect(html).not.toContain("Units &amp; parking");
  expect(html).toContain("Parking P30");
});

it("shows the whole bill's monthly amortization, not only the quoted units'", async () => {
  fixture.saved = true;
  const html = await render();
  // 11,000 + 4 × 2,500, not the deal's quoted 15,660,655.
  expect(html).toMatch(/Monthly<\/dt><dd[^>]*>₱21,000\.00</);
});

it("adds a unit through the opportunity's unit picker, never as a blank line", async () => {
  expect(await render("bill")).toContain(">Add or change unit</button>");
  fixture.canChangeUnits = false;
  expect(await render("bill")).not.toContain("Add or change unit");
  fixture.canChangeUnits = true;
  fixture.dealStatus = "lost";
  expect(await render("bill")).not.toContain("Add or change unit");
});

it("lists the contact's required documents, checked once a file is attached", async () => {
  fixture.saved = true;
  const html = await render("documents");
  // The contact's one Contract to sell becomes one per bill line.
  expect(html).toContain("1 / 3");
  expect(html).toContain("Contracts to sell");
  expect(html).toContain("2BR – 2A");
  expect(html).toContain("Valid government-issued ID");
  expect(html).toContain("Proof of billing");
});

it("opens on Overview, falls back to it for an unknown tab, and marks the open tab", async () => {
  fixture.saved = true;
  for (const html of [await render(), await render("nope")]) {
    expect(html).toMatch(/aria-current="page"[^>]*>Overview</);
    expect(html).toContain("Balance due");
    expect(html).not.toContain("Edit schedule");
  }
  const payments = await render("payments");
  expect(payments).toMatch(/aria-current="page"[^>]*>Payments</);
  expect(payments).toContain('href="/billing/deal?tab=payments"');
});

it("shows each tab's own panel, with Details and the statement on every tab", async () => {
  fixture.saved = true;
  const panels = {
    bill: "Quoted terms",
    schedule: "Edit schedule",
    payments: "Invoice no. INV-2026-001",
    documents: "1 / 3",
  };
  for (const [tab, text] of Object.entries(panels)) {
    const html = await render(tab);
    expect(html).toContain(text);
    expect(html).toContain(">Details</h2>");
    expect(html).toContain("Billing statement");
    for (const other of Object.values(panels))
      if (other !== text) expect(html).not.toContain(other);
  }
});

it("shows on Overview the next payment due, without the requirements", async () => {
  fixture.saved = true;
  const html = await render();
  expect(html).toContain("Next due");
  expect(html).toMatch(/\d+ days? overdue/);
  // Unit 2A paid its reservation; 2C, the next line, still owes its own.
  expect(html).toContain("Unit 2C · Tower 1 · due Nov 17, 2026");
  // Requirements live on the Documents tab.
  expect(html).not.toContain("Proof of billing");
  expect(html).not.toContain("waiting AR");
  // The header carries the status and the place; Details no longer repeats the contact.
  expect(html).toContain("Partially paid");
  expect(html).toContain("Back to billing");
  expect(html).not.toContain(">Contact</dt>");
  expect(html).toContain(">Assigned to</dt>");
});

it("counts the bill's units and parking in Details, with the address on two lines", async () => {
  fixture.saved = true;
  expect(await render()).toContain("5 units");
  fixture.parkingOnly = true;
  const html = await render();
  expect(html).toContain("1 parking");
  expect(html).not.toContain("+ House improvement");
  expect(html).toContain("Liboron</span>");
  expect(html).toContain(">Slot P30 · Tower 1<");
  expect(html).toContain("Catigbian, Bohol, 6343</span>");
});

it("shows the History tab: what changed and who did it", async () => {
  fixture.saved = true;
  const html = (await render("history")).replace(/<[^>]+>/g, " ");
  expect(html).toContain("History");
  expect(html).toContain("Ana Santos");
  expect(html).toContain("Reservation discount");
});
