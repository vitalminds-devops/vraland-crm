import { expect, it } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  dealFirstMonthPaid,
  dealMonthlyAmortization,
  dealReservationFee,
  dealReservationPaid,
  dealReservationReceived,
  billPaid,
  billTotal,
} from "./deal-payment";

const render = (gate: SQL) => new PgDialect().sqlToQuery(gate);

it("opens each gate with its own payment type or a full payment", () => {
  expect(render(dealReservationPaid).params).toEqual(["full_payment", "reservation"]);
  expect(render(dealFirstMonthPaid).params).toEqual(["full_payment", "monthly"]);
});

it("needs reservation payments to add up to the reservation fee", () => {
  const { sql } = render(dealReservationPaid);
  expect(sql).toContain(
    `p."classification" = $2), 0) >= greatest(coalesce((select case when count(*) > 0`,
  );
  // Without fees on every bill line, the quote's: the deal's own fee first.
  expect(sql).toContain(`coalesce(coalesce("deals"."reservation_fee"`);
});

it("takes the fees set on every bill line before the quote, for both gates", () => {
  for (const [gate, column] of [
    [dealReservationPaid, "reservation_fee"],
    [dealFirstMonthPaid, "monthly_amortization"],
  ] as const) {
    const { sql } = render(gate);
    expect(sql).toContain(
      `case when count(*) > 0 and count(*) = count(bi."${column}") then sum(bi."${column}") end`,
    );
    expect(sql).toContain(`where b."deal_id" = "deals"."id")`);
    expect(sql.indexOf(`count(bi."${column}")`)).toBeLessThan(sql.indexOf(`"deals"."${column}"`));
  }
});

it("adds each parking slot's reservation fee", () => {
  const { sql } = render(dealReservationFee);
  expect(sql).toContain(`select sum(s."reservation_fee") from "parking_slots" s`);
  expect(sql).toContain(`s."id" = any("deals"."parking_slot_ids")`);
  // Neither set stays "no fee", so any reservation payment opens the gate as before.
  expect(sql.replace(/\s+/g, " ")).toMatch(/case when .* is null and .* is null then null/);
});

it("takes a deal's own reservation fee as the total, else sums each unit's type fee", () => {
  const { sql } = render(dealReservationFee);
  expect(sql.indexOf(`"deals"."reservation_fee"`)).toBeLessThan(sql.indexOf("sum("));
  expect(sql).toContain(`select sum(ut."reservation_fee") from "units" u`);
  expect(sql).toContain(`join "unit_types" ut on ut."id" = u."unit_type_id"`);
  expect(sql).toContain(`u."id" = any("deals"."unit_ids")`);
  // The units come only from the unit list; the retired unit_id and property-wide fees are not used.
  expect(sql).not.toContain(`"deals"."unit_id"`);
  expect(sql).not.toContain(`pr."reservation_fee"`);
});

it("sums each unit's type monthly amortization the same way", () => {
  const { sql } = render(dealMonthlyAmortization);
  expect(sql).toContain(`select sum(ut."monthly_amortization") from "units" u`);
  expect(sql).not.toContain("monthly_rent");
  expect(render(dealFirstMonthPaid).sql).toContain(`sum(ut."monthly_amortization")`);
});

it("ignores removed payments and treats a fully paid bill as passing", () => {
  const { sql } = render(dealFirstMonthPaid);
  expect(sql.match(/p\."deleted_at" is null/g)).toHaveLength(3);
  expect(sql).toContain(
    `>= ("bills"."unit_price" - "bills"."reservation_discount" + "bills"."vat_amount" + "bills"."miscellaneous_fee")`,
  );
});

it("holds units on any reservation payment, even below a fee that rose since", () => {
  const { sql, params } = render(dealReservationReceived);
  expect(params).toEqual(["full_payment", "reservation"]);
  expect(sql).toContain(">= greatest(0, 0.01)");
  expect(sql).not.toContain("reservation_fee");
});

it("sums a bill's live payments and total from the bills row in scope", () => {
  // Table names are explicit, so a payment's own id can never stand in for the bill's.
  expect(render(billPaid()).sql).toContain(`p."bill_id" = "bills"."id" and p."deleted_at" is null`);
  expect(render(billPaid()).params).toEqual([]);
  expect(render(billPaid("reservation")).params).toEqual(["reservation"]);
  expect(render(billTotal).sql).toBe(
    `("bills"."unit_price" - "bills"."reservation_discount" + "bills"."vat_amount" + "bills"."miscellaneous_fee")`,
  );
});

it("adds the House improvement lines' fees to what Reservation and Won need", () => {
  const reservation = render(dealReservationPaid).sql;
  expect(reservation).toMatch(
    /\+ coalesce\(\(select sum\(bi."reservation_fee"\) from "bill_items" bi\s+join "bills" b on b."id" = bi."bill_id"\s+where b."deal_id" = "deals"."id" and bi."house_improvement"\), 0\)/,
  );
  expect(render(dealFirstMonthPaid).sql).toContain(`select sum(bi."monthly_amortization")`);
});
