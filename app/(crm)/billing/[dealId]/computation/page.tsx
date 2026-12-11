import { notFound, redirect } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { UrlParamSelect } from "@/components/common/url-param-select";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { VraMark } from "@/components/common/vra-mark";
import { PrintButton } from "@/components/common/print-button";
import {
  computationSheet,
  FINANCING_ESTIMATES,
  monthlyAmortization,
} from "@/features/billing/lib/computation-sheet";
import { mergeSchedules } from "@/features/billing/lib/payment-schedule";
import { amount } from "@/features/billing/lib/format";
import { splitLines } from "@/features/billing/lib/parking-lines";
import { vatRates } from "@/features/billing/lib/vat";
import { getDealBilling } from "@/features/billing/queries/billing.queries";
import { getSheetUnits } from "@/features/billing/queries/computation-sheet.queries";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import styles from "./sheet.module.css";

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
/** "05-Nov-26", as the sales team writes due dates. */
const due = (on: string) =>
  `${on.slice(8, 10)}-${monthYear.format(new Date(`${on}T00:00:00Z`)).replace(" ", "-")}`;
const peso = (cents: number) => amount(cents / 100);
const unique = (values: (string | null)[]) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))].join(", ");

export default async function ComputationSheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ dealId: string }>;
  searchParams: Promise<{ line?: string | string[] }>;
}) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  if (!canViewBilling(context)) redirect("/forbidden");
  const [{ dealId }, { line }] = await Promise.all([params, searchParams]);
  const bill = await getDealBilling(dealId);
  if (!bill) notFound();

  // One sheet per unit or parking slot, each with its own schedule; the first unless one is picked.
  // A unit with a House improvement can also be shown with it on one sheet ("merge:<unit line>").
  const merges = bill.lines.flatMap((unitLine) => {
    if (!unitLine.id || !unitLine.unitId || unitLine.houseImprovement || unitLine.parking)
      return [];
    const improvements = bill.lines.filter(
      (other) => other.houseImprovement && other.unitId === unitLine.unitId && other.id,
    );
    if (!improvements.length) return [];
    const label =
      bill.sections.find((option) => option.id === unitLine.id)?.label ?? unitLine.unitLabel;
    return [
      {
        id: `merge:${unitLine.id}`,
        label: `${label} + House improvement`,
        lineIds: [unitLine.id, ...improvements.map((other) => other.id!)],
      },
    ];
  });
  // A unit with House improvement opens on its merged sheet, as the sales team hands it out.
  const merge = merges.find((option) => option.id === line) ?? (line ? undefined : merges[0]);
  const section = merge
    ? undefined
    : (bill.sections.find((option) => option.id === line) ?? bill.sections[0]);
  const picked = merge
    ? bill.sections.filter((option) => merge.lineIds.includes(option.id))
    : section
      ? [section]
      : [];
  const lines = picked.length
    ? bill.lines.filter((option) => picked.some((each) => each.id === option.id))
    : bill.lines;
  const sheet = computationSheet({
    lines,
    reservationDiscount: picked.length
      ? String(picked.reduce((sum, each) => sum + Number(each.discount), 0))
      : bill.reservationDiscount,
    schedule: merge
      ? mergeSchedules(picked.map((each) => each.schedule))
      : (section?.schedule ?? []),
    // Merged, the MCC sits on the Balance only when every line puts it there.
    miscOnBalance: picked.length > 0 && picked.every((each) => each.miscOnBalance),
  });
  const split = splitLines(lines);
  // House improvement has its own row under the unit price, as on the sales team's sheet.
  const improvement = lines
    .filter((option) => option.houseImprovement)
    .reduce((sum, option) => sum + Math.round(Number(option.unitPrice) * 100), 0);
  const miscOnBalance = picked.length > 0 && picked.every((each) => each.miscOnBalance);
  const unitIds = [...new Set(lines.flatMap((option) => (option.unitId ? [option.unitId] : [])))];
  const sheetUnits = await getSheetUnits(unitIds);
  const applicant = bill.applicantDetails;
  const buyer =
    applicant.firstName || applicant.lastName
      ? formatContactName(applicant)
      : [bill.firstName, bill.lastName].filter(Boolean).join(" ");
  const area = sheetUnits.every((unit) => unit.area)
    ? sheetUnits.reduce((sum, unit) => sum + Number(unit.area), 0)
    : null;
  const months = sheet.rows.filter(
    (row) => row.label !== "Reservation" && row.label !== "Balance",
  ).length;
  // The reservation is payment 0; the months count from 1.
  let counted = 0;
  const numbers = sheet.rows.map((row) =>
    row.label === "Reservation" ? 0 : row.label === "Balance" ? "" : ++counted,
  );
  // The downpayment (reservation and months) and the balance, each as a percent of the net price.
  const balance = sheet.rows
    .filter((row) => row.label === "Balance")
    .reduce((sum, row) => sum + row.price, 0);
  const downpayment = sheet.rows.reduce((sum, row) => sum + row.price, 0) - balance;
  const percentOf = (cents: number) =>
    sheet.net ? Number(((cents / sheet.net) * 100).toFixed(2)) : 0;
  const totals = sheet.rows.reduce(
    (sum, row) => ({
      price: sum.price + row.price,
      misc: sum.misc + row.misc,
      total: sum.total + row.total,
    }),
    { price: 0, misc: 0, total: 0 },
  );

  return (
    <PageContainer className="print:p-0">
      <div className="sheet-actions">
        <PageHeader
          title="Computation sheet"
          description={`${bill.dealCode} · ${buyer || bill.title}`}
          actions={
            <>
              {bill.sections.length > 1 && (merge || section) && (
                <UrlParamSelect
                  name="line"
                  label="Unit"
                  options={[
                    ...bill.sections.map((option) => ({ id: option.id, label: option.label })),
                    ...merges.map((option) => ({ id: option.id, label: option.label })),
                  ]}
                  value={merge?.id ?? section!.id}
                />
              )}
              <PrintButton />
              <BackButton fallbackHref={`/billing/${dealId}`} label="Back to bill" />
            </>
          }
        />
      </div>
      <article className={`${styles.sheet} mt-6 print:mt-0`}>
        <header className={styles.head}>
          <div className="flex items-center gap-2">
            <VraMark className="size-11" paper />
            <span className="text-[15px] tracking-[0.08em] text-[#443086]">
              <b>VRA</b> LAND
            </span>
          </div>
          <h1>COMPUTATION SHEET</h1>
          <span />
        </header>

        <dl className={styles.facts}>
          <dt>Name of Buyer:</dt>
          <dd style={{ gridColumn: "span 3" }}>{buyer}</dd>
          <dt>Project:</dt>
          <dd>{bill.developmentName}</dd>
          <dt>Unit type:</dt>
          <dd>{unique(sheetUnits.map((unit) => unit.type))}</dd>
          <dt>Tower:</dt>
          <dd>{unique(sheetUnits.map((unit) => unit.property)) || bill.propertyTitle}</dd>
          <dt>Floor Area:</dt>
          <dd>{area ? `${Number(area.toFixed(2))} sq m` : ""}</dd>
          <dt>Unit No.:</dt>
          <dd style={{ gridColumn: "span 3" }}>
            {unique(sheetUnits.map((unit) => unit.code)) || lines[0]?.unitLabel}
          </dd>
        </dl>

        <div className={styles.band} aria-hidden="true" />
        <table className={styles.prices}>
          <tbody>
            <tr className={improvement ? styles.strong : `${styles.strong} ${styles.ruled}`}>
              <td colSpan={2}>UNIT PRICE</td>
              <td>
                {peso((split.parking.length ? split.unitsTotal : sheet.selling) - improvement)}
              </td>
            </tr>
            {improvement > 0 && (
              <tr
                className={
                  split.parking.length ? styles.strong : `${styles.strong} ${styles.ruled}`
                }
              >
                <td colSpan={2}>HOUSE IMPROVEMENT</td>
                <td>{peso(improvement)}</td>
              </tr>
            )}
            {split.parking.length > 0 && (
              <tr className={styles.strong}>
                <td colSpan={2}>PARKING</td>
                <td>{peso(split.parkingTotal)}</td>
              </tr>
            )}
            <tr className={`${styles.strong} ${styles.ruled}`}>
              <td colSpan={2}>SELLING PRICE</td>
              <td>{peso(sheet.selling)}</td>
            </tr>
            <tr className={styles.muted}>
              <td colSpan={2}>Less:{sheet.discountPercent ? ` ${sheet.discountPercent}%` : ""}</td>
              <td>{sheet.discount ? peso(sheet.discount) : "-"}</td>
            </tr>
            <tr className={`${styles.strong} ${styles.ruled}`}>
              <td colSpan={2}>NET SELLING PRICE AFTER DISCOUNT</td>
              <td>{peso(sheet.net)}</td>
            </tr>
            <tr className={styles.muted}>
              <td colSpan={2}>Add:</td>
              <td />
            </tr>
            {sheet.vat > 0 && (
              <tr>
                <td />
                <td>{vatRates(lines)} VAT</td>
                <td>{peso(sheet.vat)}</td>
              </tr>
            )}
            <tr>
              <td />
              <td>
                {sheet.miscPercent ? `${sheet.miscPercent}% ` : ""}Miscellaneous Customer Charges
                (MCC){" "}
                {sheet.misc > 0 && (
                  <span className="text-[11px] text-[#52525b]">
                    ({miscOnBalance ? "with balance" : "monthly installment"})
                  </span>
                )}
              </td>
              <td>{peso(sheet.misc)}</td>
            </tr>
            <tr className={`${styles.strong} ${styles.total}`}>
              <td colSpan={2}>TOTAL NET SELLING PRICE VRA LAND RECEIVABLE</td>
              <td>{peso(sheet.total)}</td>
            </tr>
          </tbody>
        </table>

        <div className={styles.band}>PAYMENT SCHEDULE</div>
        {/* The downpayment: the reservation and the months, before the balance. */}
        {downpayment > 0 && (
          <p className={styles.downpayment}>
            <span>
              <b className={styles.chip}>{percentOf(downpayment)}</b> % DOWNPAYMENT (Net of Selling
              Price after discount)
            </span>
            <b>{peso(downpayment)}</b>
          </p>
        )}
        <table className={styles.schedule}>
          <thead>
            <tr>
              <th />
              <th>{months ? `${months} MONTHS DOWNPAYMENT` : "PAYMENT"}</th>
              <th>DUE DATE</th>
              <th>AMOUNT</th>
              <th>MCC</th>
              <th>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, index) => (
              <tr key={index}>
                <td>{numbers[index]}</td>
                <td>
                  {row.label === "Reservation"
                    ? "Reservation Deposit"
                    : row.label === "Balance"
                      ? `${percentOf(row.price)} % Balance`
                      : row.misc
                        ? "Monthly Downpayment + MCC"
                        : "Monthly Downpayment"}
                </td>
                <td>{due(row.dueOn)}</td>
                <td>{peso(row.price)}</td>
                <td>{row.misc ? peso(row.misc) : "-"}</td>
                <td>{peso(row.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td />
              <td>TOTAL</td>
              <td />
              <td>{peso(totals.price)}</td>
              <td>{peso(totals.misc)}</td>
              <td>{peso(totals.total)}</td>
            </tr>
          </tfoot>
        </table>

        <div className={styles.note}>
          <b>NOTE:</b>
          <p>
            Price is subject to change without prior notice. This table is for general reference
            only.
          </p>
          <p>
            Discounts may be conditional and are subject to change upon breach of such conditions.
          </p>
          <p>All check payments should be made payable to VRA LAND, INC.</p>
          <p>
            Reservation of units is subject to availability upon submission of the required
            reservation documents and payment.
          </p>
        </div>

        {balance > 0 && (
          <table className={styles.financing}>
            <thead>
              <tr>
                <th colSpan={2}>ESTIMATED FINANCING AMORTIZATIONS:</th>
              </tr>
            </thead>
            <tbody>
              {FINANCING_ESTIMATES.map((option) => (
                <tr key={option.lender}>
                  <td>
                    {option.lender} {option.years} years @ {option.rate}% assumed interest rate
                  </td>
                  <td>{peso(monthlyAmortization(balance, option.years, option.rate))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className={styles.signatures}>
          <div>
            <b>Prepared by:</b>
            <span>Seller&apos;s signature over printed name</span>
          </div>
          <div>
            <b>Conforme:</b>
            <span>Buyer&apos;s signature over printed name</span>
          </div>
        </div>
      </article>
    </PageContainer>
  );
}
