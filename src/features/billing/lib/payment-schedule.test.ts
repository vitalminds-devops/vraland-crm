import { describe, expect, it } from "vitest";
import {
  addMonths,
  monthlyDates,
  defaultSchedule,
  MAX_SCHEDULE_ROWS,
  scheduleCents,
  scheduleStatuses,
} from "./payment-schedule";

describe("addMonths", () => {
  it("keeps the day, or clamps to the month's last day", () => {
    expect(addMonths("2026-01-15", 1)).toBe("2026-02-15");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });
});

describe("defaultSchedule", () => {
  it("puts the reservation first, then monthly rows, the last taking the rest", () => {
    const rows = defaultSchedule({
      total: "100000",
      reservationFee: "20000",
      monthlyAmortization: "30000",
      startOn: "2026-12-01",
    });
    expect(rows).toEqual([
      { label: "Reservation", dueOn: "2026-12-01", amount: "20000.00" },
      { label: "Month 1", dueOn: "2027-01-01", amount: "30000.00" },
      { label: "Month 2", dueOn: "2027-02-01", amount: "30000.00" },
      { label: "Month 3", dueOn: "2027-03-01", amount: "20000.00" },
    ]);
    expect(scheduleCents(rows)).toBe(10_000_000);
  });

  it("makes one Balance row without a monthly amount", () => {
    expect(
      defaultSchedule({
        total: "5000.50",
        reservationFee: null,
        monthlyAmortization: null,
        startOn: "2026-12-01",
      }),
    ).toEqual([{ label: "Balance", dueOn: "2027-01-01", amount: "5000.50" }]);
  });

  it("stops at the row limit and still adds up to the total", () => {
    const rows = defaultSchedule({
      total: "1000000",
      reservationFee: "1",
      monthlyAmortization: "1",
      startOn: "2026-12-01",
    });
    expect(rows).toHaveLength(MAX_SCHEDULE_ROWS);
    expect(rows.at(-1)?.label).toBe("Balance");
    expect(scheduleCents(rows)).toBe(100_000_000);
  });
});

describe("scheduleStatuses", () => {
  const rows = [
    { dueOn: "2026-10-01", amount: "100" },
    { dueOn: "2026-11-01", amount: "100" },
    { dueOn: "2026-12-15", amount: "100" },
    { dueOn: "2027-01-01", amount: "100" },
  ];

  it("applies payments to the earliest rows first", () => {
    expect(scheduleStatuses(rows, "250", "2026-12-01")).toEqual([
      "paid",
      "paid",
      "partial",
      "upcoming",
    ]);
  });

  it("marks unpaid past rows overdue, partly paid or not", () => {
    expect(scheduleStatuses(rows, "150", "2026-12-01")).toEqual([
      "paid",
      "overdue",
      "upcoming",
      "upcoming",
    ]);
  });
});

describe("monthlyDates", () => {
  it("re-dates every row a month apart from the first due date, keeping labels and amounts", () => {
    const rows = [
      { label: "Reservation", dueOn: "2026-11-25", amount: "40000.00" },
      { label: "Month 1", dueOn: "2026-12-25", amount: "40000.00" },
      { label: "Month 2", dueOn: "2027-01-25", amount: "40000.00" },
    ];
    expect(monthlyDates(rows, "2027-01-31")).toEqual([
      { label: "Reservation", dueOn: "2027-01-31", amount: "40000.00" },
      { label: "Month 1", dueOn: "2027-02-28", amount: "40000.00" },
      { label: "Month 2", dueOn: "2027-03-31", amount: "40000.00" },
    ]);
  });
});
