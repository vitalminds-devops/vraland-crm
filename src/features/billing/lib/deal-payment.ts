import { sql, type SQL } from "drizzle-orm";

/**
 * A bill's total: unit prices less the reservation discount, plus VAT and miscellaneous fees. Reads the
 * `bills` row in scope, so the outer query must select from `bills` (not an alias).
 */
export const billTotal = sql<string>`("bills"."unit_price" - "bills"."reservation_discount" + "bills"."vat_amount" + "bills"."miscellaneous_fee")`;

/** What the `bills` row in scope has been paid with live payments, optionally of one classification. */
export const billPaid = (classification?: string) =>
  sql<string>`coalesce((select sum(p."amount") from "payments" p
    where p."bill_id" = "bills"."id" and p."deleted_at" is null${
      classification ? sql` and p."classification" = ${classification}` : sql``
    }), 0)`;

/**
 * The day an opportunity was first paid, whatever the payment was recorded as (reservation, full
 * payment or monthly): a sale counts from then, once, however many parts it is paid in, so it
 * never depends on the biller picking the right kind. For a query that has "deals" in it.
 */
export const dealReservedOn = sql<string | null>`(select min(p."paid_on") from "payments" p
    inner join "bills" b on b."id" = p."bill_id"
    where b."deal_id" = "deals"."id" and p."deleted_at" is null)`;

/**
 * The day a sale counts from: its first payment, else (an older sale with no payment recorded)
 * the day it was won.
 */
export const dealSoldOn = sql<string | null>`coalesce(${dealReservedOn},
    case when "deals"."status" = 'won' then "deals"."actual_close_date" end)`;

/**
 * What a sale is worth: its bills' totals (unit price less the reservation discount, plus VAT and
 * miscellaneous fees), the same as Expected, else the opportunity's Value when it has no bill. For a
 * query that has "deals" in it.
 */
export const dealSaleValue = sql<string>`coalesce((select sum(b."unit_price" - b."reservation_discount"
    + b."vat_amount" + b."miscellaneous_fee") from "bills" b where b."deal_id" = "deals"."id"),
    "deals"."amount")`;

/** Paid so far on the opportunity's bills, for a query that has "deals" in it. */
export const dealPaid = sql<string>`coalesce((select sum(p."amount") from "payments" p
    inner join "bills" b on b."id" = p."bill_id"
    where b."deal_id" = "deals"."id" and p."deleted_at" is null), 0)`;

/**
 * Whether the opportunity's bill has live payments of this classification adding up to `due`
 * (at least one centavo), a full payment, or is paid in full: a settled bill takes no more
 * payments, so it must not leave the lead stuck behind a gate.
 * Written with explicit table names: drizzle drops them in single-table selects, which made `id` ambiguous.
 */
const dealPaidAs = (classification: string, due: SQL) => sql<boolean>`exists (
  select 1 from "bills"
  where "bills"."deal_id" = "deals"."id" and (
    ${billPaid("full_payment")} > 0
    or ${billPaid(classification)} >= greatest(${due}, 0.01)
    or ${billPaid()} >= ${billTotal}
  )
)`;

/**
 * An amount set on each unit type, summed over the deal's units. Null when none of them sets it. Property-wide amounts are no longer used.
 */
const perUnit = (column: "reservation_fee" | "monthly_amortization") => {
  const typeAmount = sql.raw(`ut."${column}"`);
  return sql`(select sum(${typeAmount}) from "units" u
    join "unit_types" ut on ut."id" = u."unit_type_id"
    where u."id" = any("deals"."unit_ids"))`;
};

/** The reservation fees of the deal's parking slots. */
export const parkingReservationFee = sql`(select sum(s."reservation_fee") from "parking_slots" s
  where s."id" = any("deals"."parking_slot_ids"))`;

/**
 * The reservation fee Billing shows and the gate needs: the deal's own total, else every unit's fee
 * plus every parking slot's. Null when none is set.
 */
export const dealReservationFee = sql<string | null>`coalesce("deals"."reservation_fee",
  case when ${perUnit("reservation_fee")} is null and ${parkingReservationFee} is null then null
  else coalesce(${perUnit("reservation_fee")}, 0) + coalesce(${parkingReservationFee}, 0) end)`;
/** The monthly amortizations of the deal's parking slots. */
export const parkingMonthlyAmortization = sql`(select sum(s."monthly_amortization") from "parking_slots" s
  where s."id" = any("deals"."parking_slot_ids"))`;

/**
 * The monthly amortization Billing shows and the gate needs: the amount quoted, else every unit's
 * plus every parking slot's. Null when none is set.
 */
export const dealMonthlyAmortization = sql<string | null>`coalesce("deals"."monthly_amortization",
  case when ${perUnit("monthly_amortization")} is null and ${parkingMonthlyAmortization} is null then null
  else coalesce(${perUnit("monthly_amortization")}, 0) + coalesce(${parkingMonthlyAmortization}, 0) end)`;

/**
 * What the House improvement lines on the deal's bill add: they are billed apart, with fees of
 * their own, so the deal's quote leaves them out.
 */
const houseImprovementLines = (column: "reservation_fee" | "monthly_amortization") => {
  const amount = sql.raw(`bi."${column}"`);
  return sql`coalesce((select sum(${amount}) from "bill_items" bi
    join "bills" b on b."id" = bi."bill_id"
    where b."deal_id" = "deals"."id" and bi."house_improvement"), 0)`;
};

/**
 * The bill's own amounts when every line on it sets one: the terms agreed in Edit bill (a line
 * given free sets 0) win over the quote and the inventory's fees. Null otherwise.
 */
const billLines = (column: "reservation_fee" | "monthly_amortization") => {
  const amount = sql.raw(`bi."${column}"`);
  return sql`(select case when count(*) > 0 and count(*) = count(${amount}) then sum(${amount}) end
    from "bill_items" bi
    join "bills" b on b."id" = bi."bill_id"
    where b."deal_id" = "deals"."id")`;
};

/** Reservation payments covering the reservation fee (or a Full payment) unlock Opportunity → Reservation; none set means any amount. */
export const dealReservationPaid = dealPaidAs(
  "reservation",
  sql`coalesce(${billLines("reservation_fee")}, coalesce(${dealReservationFee}, 0) + ${houseImprovementLines("reservation_fee")})`,
);
/**
 * Any live reservation (or full) payment at all. Holds the units even when the fee quoted later
 * rose (a unit or slot added), so paid-for units never go back on sale while money is held.
 */
export const dealReservationReceived = dealPaidAs("reservation", sql`0`);
/** Monthly payments covering the monthly amortization (or a Full payment) unlock Reservation → Won; none set means any amount. */
export const dealFirstMonthPaid = dealPaidAs(
  "monthly",
  sql`coalesce(${billLines("monthly_amortization")}, coalesce(${dealMonthlyAmortization}, 0) + ${houseImprovementLines("monthly_amortization")})`,
);
