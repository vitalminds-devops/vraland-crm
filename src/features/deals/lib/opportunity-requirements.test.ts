import { expect, it, vi } from "vitest";
import { missingOpportunityDetails } from "./opportunity-requirements";

vi.mock("@/db", () => ({ db: {} }));

function transaction(tinNumber: string | null, overrides: Record<string, unknown> = {}) {
  const files = [{ documentType: "valid_id" }];
  const query = {
    from: vi.fn().mockReturnThis(),
    leftJoin: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([
      {
        amount: "100",
        developmentId: "development",
        propertyId: "building",
        unitCount: 1,
        parkingSlotCount: 0,
        contactId: "contact",
        financing: "cash",
        tinNumber,
        currentProvince: "Cebu",
        currentCity: "Cebu City",
        currentBarangay: "Lahug",
        budgetMin: null,
        budgetMax: "2299999",
        ...overrides,
      },
    ]),
  };
  const documentQuery = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockResolvedValue(files),
  };
  return {
    select: vi.fn().mockReturnValueOnce(query).mockReturnValueOnce(documentQuery),
  } as unknown as Parameters<typeof missingOpportunityDetails>[0];
}

it.each([null, "", "   "])(
  "blocks a stage change without a TIN (%s), even with the valid ID",
  async (tin) => {
    expect(await missingOpportunityDetails(transaction(tin), "deal")).toBe(
      "Add the TIN number first.",
    );
  },
);

it("allows a stage change with a TIN and the other requirements", async () => {
  expect(await missingOpportunityDetails(transaction("123-456-789"), "deal")).toBeNull();
});

it("rejects a direct stage change that bypasses the Address step", async () => {
  expect(
    await missingOpportunityDetails(transaction("123-456-789", { currentCity: null }), "deal"),
  ).toBe("Add the address first.");
});
it("accepts an address abroad without a barangay, and still asks a Philippine one for it", async () => {
  const abroad = { currentCountry: "Australia", currentBarangay: null };
  expect(await missingOpportunityDetails(transaction("123-456-789", abroad), "deal")).toBeNull();
  expect(
    await missingOpportunityDetails(
      transaction("123-456-789", { currentCountry: "Philippines", currentBarangay: null }),
      "deal",
    ),
  ).toBe("Add the address first.");
});
it("rejects a direct stage change that bypasses property interest", async () => {
  expect(
    await missingOpportunityDetails(transaction("123-456-789", { budgetMax: null }), "deal"),
  ).toBe("Add the budget range first.");
});

it("allows parking without a unit", async () => {
  expect(
    await missingOpportunityDetails(
      transaction("123-456-789", { unitCount: 0, parkingSlotCount: 1 }),
      "deal",
    ),
  ).toBeNull();
});
it("rejects neither a unit nor parking", async () => {
  expect(
    await missingOpportunityDetails(transaction("123-456-789", { unitCount: 0 }), "deal"),
  ).toBe("Add the unit or parking first.");
});
