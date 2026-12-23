import { describe, expect, it } from "vitest";
import {
  addMonths,
  evenMonthly,
  nextDue,
  parseAsOf,
  scheduleAging,
  agingLabel,
  paidADownpaymentMonth,
  monthlyDates,
  defaultSchedule,
  MAX_SCHEDULE_ROWS,
  scheduleCents,
  mergeSchedules,
  withUnitBalanceDate,
  rowPaidBy,
  scheduleStatuses,
  scheduleBalances,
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
  it("builds 30 full monthly payments and a remaining Balance after Reservation", () => {
    const rows = defaultSchedule({
      total: "2461000",
      reservationFee: "15000",
      monthlyAmortization: "11000",
      startOn: "2026-12-07",
      months: 30,
    });
    expect(rows).toHaveLength(32);
    expect(rows[0]).toEqual({ label: "Reservation", amount: "15000.00", dueOn: "2026-12-07" });
    expect(rows[1]).toEqual({ label: "Month 1", amount: "11000.00", dueOn: "2027-01-07" });
    expect(rows[30]).toEqual({ label: "Month 30", amount: "11000.00", dueOn: "2029-06-07" });
    expect(rows[31]).toEqual({ label: "Balance", amount: "2116000.00", dueOn: "2029-07-07" });
    expect(scheduleCents(rows)).toBe(246100000);
  });

  it("stops when fully covered instead of adding payments beyond the total", () => {
    const rows = defaultSchedule({
      total: "20000",
      reservationFee: "5000",
      monthlyAmortization: "10000",
      startOn: "2026-12-07",
      months: 30,
    });
    expect(rows.map((row) => row.amount)).toEqual(["5000.00", "10000.00", "5000.00"]);
    expect(rows.at(-1)?.label).toBe("Month 2");
    expect(scheduleCents(rows)).toBe(2000000);
  });
  it("puts the reservation first, then full monthly installments, the last taking the rest", () => {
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

  it("keeps Month 1 at the full monthly amount when the reservation is larger", () => {
    const rows = defaultSchedule({
      total: "100000",
      reservationFee: "50000",
      monthlyAmortization: "30000",
      startOn: "2026-12-01",
    });
    expect(rows.map((row) => [row.label, row.amount])).toEqual([
      ["Reservation", "50000.00"],
      ["Month 1", "30000.00"],
      ["Month 2", "20000.00"],
    ]);
    expect(scheduleCents(rows)).toBe(10_000_000);
  });

  it("starts Unit 508's first monthly payment one month after its reservation", () => {
    const rows = defaultSchedule({
      total: "2461000",
      reservationFee: "15000",
      monthlyAmortization: "11000",
      startOn: "2026-12-07",
    });
    expect(rows.slice(0, 3)).toEqual([
      { label: "Reservation", dueOn: "2026-12-07", amount: "15000.00" },
      { label: "Month 1", dueOn: "2027-01-07", amount: "11000.00" },
      { label: "Month 2", dueOn: "2027-02-07", amount: "11000.00" },
    ]);
    expect(scheduleCents(rows)).toBe(246100000);
    expect(rows.at(-1)?.amount).toBe("4000.00");
  });

  it("takes the reservation off the balance when there is no monthly amount", () => {
    expect(
      defaultSchedule({
        total: "100000",
        reservationFee: "20000",
        monthlyAmortization: null,
        startOn: "2026-12-01",
      }).map((row) => [row.label, row.amount]),
    ).toEqual([
      ["Reservation", "20000.00"],
      ["Balance", "80000.00"],
    ]);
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

it("finds the schedule row a payment pays, after what was paid before it", () => {
  const rows = [
    { label: "Reservation", dueOn: "2026-12-04", amount: "15000.00" },
    { label: "Month 1", dueOn: "2027-01-04", amount: "16366.66" },
    { label: "Month 2", dueOn: "2027-02-04", amount: "16366.66" },
  ];
  expect(rowPaidBy(rows, 0)?.label).toBe("Reservation");
  expect(rowPaidBy(rows, 1_500_000)?.label).toBe("Month 1");
  // Part of Month 1 paid: the next payment still pays Month 1.
  expect(rowPaidBy(rows, 2_000_000)?.label).toBe("Month 1");
  expect(rowPaidBy(rows, 4_773_332)).toBeNull();
});

it("merges a unit's and its House improvement's schedules row by row", () => {
  const unit = [
    { label: "Reservation", dueOn: "2026-12-04", amount: "15000.00" },
    { label: "Month 1", dueOn: "2027-01-04", amount: "16366.66" },
    { label: "Month 2", dueOn: "2027-02-04", amount: "16366.66" },
  ];
  const improvement = [
    { label: "Reservation", dueOn: "2026-12-04", amount: "3891.59" },
    { label: "Month 1", dueOn: "2027-01-04", amount: "2800.00" },
    { label: "Balance", dueOn: "2027-02-04", amount: "500000.00" },
  ];
  expect(mergeSchedules([unit, improvement])).toEqual([
    { label: "Reservation", dueOn: "2026-12-04", amount: "18891.59" },
    { label: "Month 1", dueOn: "2027-01-04", amount: "19166.66" },
    { label: "Month 2", dueOn: "2027-02-04", amount: "16366.66" },
    { label: "Balance", dueOn: "2027-02-04", amount: "500000.00" },
  ]);
});

it("dates a merged Balance after the last month, as the unit's own Balance falls", () => {
  const unit = [
    { label: "Reservation", dueOn: "2026-11-05", amount: "15000.00" },
    { label: "Month 1", dueOn: "2026-12-05", amount: "11000.00" },
    { label: "Balance", dueOn: "2029-06-05", amount: "1455000.00" },
  ];
  // A House improvement with no monthly payments: one Balance, due a month after the reservation.
  const improvement = [{ label: "Balance", dueOn: "2026-12-05", amount: "500000.00" }];
  expect(mergeSchedules([unit, improvement]).at(-1)).toEqual({
    label: "Balance",
    dueOn: "2029-06-05",
    amount: "1955000.00",
  });
});

it("lets a line with no months pay its Balance with its unit's Balance", () => {
  const unit = [
    { label: "Reservation", dueOn: "2026-11-05", amount: "15000.00" },
    { label: "Month 1", dueOn: "2026-12-05", amount: "11000.00" },
    { label: "Balance", dueOn: "2029-06-05", amount: "1455000.00" },
  ];
  expect(
    withUnitBalanceDate([{ label: "Balance", dueOn: "2026-12-05", amount: "535000.00" }], unit),
  ).toEqual([{ label: "Balance", dueOn: "2029-06-05", amount: "535000.00" }]);
  // A line with months of its own keeps its dates.
  const monthly = [
    { label: "Month 1", dueOn: "2026-12-05", amount: "9166.67" },
    { label: "Balance", dueOn: "2027-01-05", amount: "1000.00" },
  ];
  expect(withUnitBalanceDate(monthly, unit)).toEqual(monthly);
});

describe("scheduleBalances", () => {
  const rows = [
    { label: "Reservation", amount: "15000.00" },
    { label: "Month 1", amount: "10000.00" },
    { label: "Month 2", amount: "10000.00" },
    { label: "Balance", amount: "100000.00" },
  ];

  it("splits what is owed into reservation, downpayment and Balance, earliest paid first", () => {
    expect(scheduleBalances(rows, 0)).toEqual({
      reservation: 15000,
      downpayment: 20000,
      balance: 100000,
      months: [10000, 10000],
    });
    expect(scheduleBalances(rows, 20000)).toEqual({
      reservation: 0,
      downpayment: 15000,
      balance: 100000,
      // 20,000 pays the 15,000 reservation, then 5,000 of Month 1.
      months: [5000, 10000],
    });
    expect(scheduleBalances(rows, 135000)).toEqual({
      reservation: 0,
      downpayment: 0,
      balance: 0,
      months: [0, 0],
    });
  });
});

describe("evenMonthly", () => {
  it("spreads what is left after the reservation, rounding up to the centavo", () => {
    expect(evenMonthly(3_000_000, 0, 30)).toBe("1000.00");
    expect(evenMonthly(100_000, 0, 3)).toBe("333.34");
    expect(evenMonthly(200_000, 50_000, 30)).toBe("50.00");
  });

  it("is empty when nothing is left", () => {
    expect(evenMonthly(0, 0, 30)).toBe("");
    expect(evenMonthly(50_000, 50_000, 30)).toBe("");
  });
});

describe("nextDue", () => {
  const rows = [
    { dueOn: "2026-01-10", amount: "1000.00" },
    { dueOn: "2026-02-10", amount: "500.00" },
  ];
  it("is the first row not fully paid, with what is left on it", () => {
    expect(nextDue(rows, 0)).toEqual({ dueOn: "2026-01-10", amount: 1000 });
    expect(nextDue(rows, "1200.00")).toEqual({ dueOn: "2026-02-10", amount: 300 });
  });
  it("is null once everything is paid", () => {
    expect(nextDue(rows, 1500)).toBeNull();
    expect(nextDue([], 0)).toBeNull();
  });
});

describe("paidADownpaymentMonth", () => {
  it("needs a whole month paid, not part of one", () => {
    expect(paidADownpaymentMonth([0, 500, 500])).toBe(true);
    expect(paidADownpaymentMonth([0, 0, 0])).toBe(true);
    expect(paidADownpaymentMonth([200, 500, 500])).toBe(false);
    expect(paidADownpaymentMonth([])).toBe(false);
  });
});

describe("scheduleAging", () => {
  const rows = [
    { dueOn: "2026-08-01", amount: "100.00" }, // 144 days late on Dec 23
    { dueOn: "2026-10-01", amount: "100.00" }, // 83
    { dueOn: "2026-11-01", amount: "100.00" }, // 52
    { dueOn: "2026-12-01", amount: "100.00" }, // 22
    { dueOn: "2026-12-23", amount: "100.00" }, // due today: not late yet
    { dueOn: "2027-01-01", amount: "100.00" },
  ];

  it("sorts what is owed into 30-day steps, as far as the oldest", () => {
    // 144 days is the 5th step (121–150).
    expect(scheduleAging(rows, 0, "2026-12-23")).toEqual({
      notDue: 200,
      late: [100, 100, 100, 0, 100],
    });
  });

  it("lets payments cover the earliest first, part of a payment staying in its step", () => {
    expect(scheduleAging(rows, "150.00", "2026-12-23")).toEqual({
      notDue: 200,
      late: [100, 100, 50],
    });
  });

  it("puts the 30th day in 1–30 and the 31st in 31–60", () => {
    const one = (dueOn: string) => scheduleAging([{ dueOn, amount: "1.00" }], 0, "2026-12-31");
    expect(one("2026-12-01").late).toEqual([1]);
    expect(one("2026-11-30").late).toEqual([0, 1]);
  });

  it("labels each step", () => {
    expect([0, 1, 3].map(agingLabel)).toEqual(["1–30 days", "31–60 days", "91–120 days"]);
  });
});

describe("parseAsOf", () => {
  it("keeps a real past date and falls back to today otherwise", () => {
    expect(parseAsOf("2026-11-30", "2026-12-23")).toBe("2026-11-30");
    expect(parseAsOf("2027-01-05", "2026-12-23")).toBe("2026-12-23");
    expect(parseAsOf("2026-02-30", "2026-12-23")).toBe("2026-12-23");
    expect(parseAsOf("yesterday", "2026-12-23")).toBe("2026-12-23");
    expect(parseAsOf(null, "2026-12-23")).toBe("2026-12-23");
  });
});
