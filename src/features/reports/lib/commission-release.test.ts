import { describe, expect, it } from "vitest";
import {
  combinedProgress,
  commissionRelease,
  scheduleProgress,
  sharesChanged,
} from "./commission-release";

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

describe("sharesChanged", () => {
  const a = { userId: "a", amount: 100 };
  const b = { userId: "b", amount: 50 };
  it("ignores order and sub-centavo noise", () => {
    expect(sharesChanged([a, b], [b, { userId: "a", amount: 100.001 }])).toBe(false);
  });
  it("sees a new amount, a new person or a dropped share", () => {
    expect(sharesChanged([a], [{ userId: "a", amount: 90 }])).toBe(true);
    expect(sharesChanged([a], [a, b])).toBe(true);
    expect(sharesChanged([a, b], [a])).toBe(true);
  });
});

describe("scheduleProgress", () => {
  const rows = [
    { label: "Reservation", amount: "5000.00" },
    { label: "Month 1", amount: "1000.00" },
    { label: "Month 2", amount: "1000.00" },
    { label: "Balance", amount: "50000.00" },
  ];
  it("counts monthly payments fully covered, the earliest first", () => {
    expect(scheduleProgress(rows, 0)).toEqual({ monthsPaid: 0, fullyPaid: false });
    expect(scheduleProgress(rows, 6500)).toEqual({ monthsPaid: 1, fullyPaid: false });
    expect(scheduleProgress(rows, 57000)).toEqual({ monthsPaid: 2, fullyPaid: true });
  });
  it("is never fully paid without a schedule", () => {
    expect(scheduleProgress([], 1000)).toEqual({ monthsPaid: 0, fullyPaid: false });
  });
});

describe("combinedProgress", () => {
  // A unit 15 months in and a second unit 12 months in: 12 are released, not 27.
  it("follows the unit that is furthest behind", () => {
    expect(
      combinedProgress([
        { monthsPaid: 15, fullyPaid: false },
        { monthsPaid: 12, fullyPaid: false },
      ]),
    ).toEqual({ monthsPaid: 12, fullyPaid: false });
    expect(
      combinedProgress([
        { monthsPaid: 30, fullyPaid: true },
        { monthsPaid: 30, fullyPaid: true },
      ]).fullyPaid,
    ).toBe(true);
  });
});
