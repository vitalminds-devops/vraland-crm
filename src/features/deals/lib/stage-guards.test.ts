import { beforeEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ paid: 0, receipt: false, signedCts: null as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/features/billing/lib/billing-inventory", () => ({
  readDealPayments: async () => ({ paid: fixture.paid, total: 100 }),
  isFullyPaid: () => false,
  receiptWaiting: async () => fixture.receipt,
}));
vi.mock("./deal-inventory", () => ({
  heldElsewhere: async () => [],
  heldElsewhereMessage: () => "",
}));
vi.mock("@/features/billing/lib/signed-cts", () => ({
  allCtsSigned: async () => Boolean(fixture.signedCts),
}));
vi.mock("./opportunity-requirements", () => ({ missingOpportunityDetails: async () => null }));

const { inventoryOrPaymentRefusal } = await import("./stage-guards");

const deal = { id: "deal", organizationId: "org", unitIds: ["unit"], parkingSlotIds: [] };
const stage = (
  slug: string,
  flags: Partial<{ isWonStage: boolean; isLostStage: boolean; isCancelledStage: boolean }> = {},
) => ({
  slug,
  isWonStage: false,
  isLostStage: false,
  isCancelledStage: false,
  ...flags,
});
const refusal = (from: ReturnType<typeof stage>, to: ReturnType<typeof stage>) =>
  inventoryOrPaymentRefusal({} as never, deal, from, to);

beforeEach(() => {
  fixture.paid = 0;
  fixture.receipt = false;
});

it("keeps an opportunity with a waiting AR from going back to Leads or closing", async () => {
  fixture.receipt = true;
  expect(await refusal(stage("opportunity"), stage("leads"))).toMatch(/AR waiting.*back to Leads/);
  // A lead has no bill, so it is pointed to Void AR.
  expect(await refusal(stage("leads"), stage("lost", { isLostStage: true }))).toBe(
    "This lead has an AR waiting. Void it from the contact's Documents before closing.",
  );
  expect(
    await refusal(stage("opportunity"), stage("cancelled", { isCancelledStage: true })),
  ).toMatch(/AR waiting/);
  // Moving forward is not held up.
  expect(await refusal(stage("leads"), stage("opportunity"))).toBeNull();
});

it("lets an opportunity with no money held go back or close", async () => {
  expect(await refusal(stage("opportunity"), stage("leads"))).toBeNull();
  expect(await refusal(stage("opportunity"), stage("lost", { isLostStage: true }))).toBeNull();
});

it("needs the signed CTS before Won", async () => {
  const won = stage("closed-won", { isWonStage: true });
  expect(await refusal(stage("reservation"), won)).toBe(
    "Upload the signed CTS of every bill line in Billing first.",
  );
  fixture.signedCts = "doc";
  expect(await refusal(stage("reservation"), won)).toBeNull();
  fixture.signedCts = null;
  // Already Won (say, an admin fixing the outcome) is not asked again.
  expect(await refusal(won, won)).toBeNull();
});
