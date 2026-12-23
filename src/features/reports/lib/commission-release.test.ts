import { describe, expect, it } from "vitest";
import { commissionRelease } from "./commission-release";

describe("commissionRelease", () => {
  // The sample sheet: ₱2,300,000 at 3% is ₱69,000; 30 × ₱345, then ₱58,650 at turnover.
  it("splits 15% over 30 installments and the rest at turnover", () => {
    const release = commissionRelease({
      commission: 69_000,
      incentive: 0,
      monthsPaid: 0,
      fullyPaid: false,
    });
    expect(release).toMatchObject({ perInstallment: 345, turnover: 58_650, released: 0 });
    expect(release.pending).toBe(69_000);
  });

  it("releases one installment per month paid, the incentive at once, less 10% tax", () => {
    expect(
      commissionRelease({ commission: 69_000, incentive: 8_000, monthsPaid: 10, fullyPaid: false }),
    ).toMatchObject({
      installmentsReleased: 10,
      released: 11_450,
      tax: 1_145,
      net: 10_305,
      pending: 65_550,
    });
  });

  it("releases everything once paid in full, and never more than 30 installments", () => {
    const full = commissionRelease({
      commission: 69_000,
      incentive: 0,
      monthsPaid: 12,
      fullyPaid: true,
    });
    expect(full).toMatchObject({ installmentsReleased: 30, released: 69_000, pending: 0 });
    expect(
      commissionRelease({ commission: 69_000, incentive: 0, monthsPaid: 40, fullyPaid: false })
        .installmentsReleased,
    ).toBe(30);
  });

  it("keeps the turnover exact when the installment rounds", () => {
    const release = commissionRelease({
      commission: 1_000,
      incentive: 0,
      monthsPaid: 0,
      fullyPaid: true,
    });
    expect(release.perInstallment * 30 + release.turnover).toBeCloseTo(1_000, 2);
  });
});
