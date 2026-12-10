import { notFound, redirect } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { UrlParamSelect } from "@/components/common/url-param-select";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { VraMark } from "@/components/common/vra-mark";
import { PrintButton } from "@/components/common/print-button";
import { computationSheet } from "@/features/billing/lib/computation-sheet";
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
/** "Dec-26", as the sales team writes due dates. */
const due = (on: string) => monthYear.format(new Date(`${on}T00:00:00Z`)).replace(" ", "-");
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
  const section = bill.sections.find((option) => option.id === line) ?? bill.sections[0];
  const lines = section ? bill.lines.filter((option) => option.id === section.id) : bill.lines;
  const sheet = computationSheet({
    lines,
    reservationDiscount: section ? section.discount : bill.reservationDiscount,
    schedule: section?.schedule ?? [],
    miscOnBalance: section?.miscOnBalance,
  });
  const split = splitLines(lines);
  const unitIds = lines.flatMap((option) => (option.unitId ? [option.unitId] : []));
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
              {bill.sections.length > 1 && section && (
                <UrlParamSelect
                  name="line"
                  label="Unit"
                  options={bill.sections.map((option) => ({ id: option.id, label: option.label }))}
                  value={section.id}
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
          <div className="flex flex-col items-center gap-1">
            <VraMark className="size-14" paper />
            <span className="text-[11px] tracking-[0.2em] text-[#443086]">VRA LAND</span>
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
            <tr className={`${styles.strong} ${styles.ruled}`}>
              <td colSpan={2}>UNIT PRICE</td>
              <td>{peso(split.parking.length ? split.unitsTotal : sheet.selling)}</td>
            </tr>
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
              <td colSpan={2}>LESS{sheet.discountPercent ? `: ${sheet.discountPercent}%` : ""}</td>
              <td>{peso(sheet.discount)}</td>
            </tr>
            <tr className={`${styles.strong} ${styles.ruled}`}>
              <td colSpan={2}>NET SELLING PRICE AFTER DISCOUNT</td>
              <td>{peso(sheet.net)}</td>
            </tr>
            <tr>
              <td>Add:</td>
              <td>{vatRates(lines) || "No"} VAT</td>
              <td>{sheet.vat ? peso(sheet.vat) : ""}</td>
            </tr>
            <tr>
              <td />
              <td>
                {sheet.miscPercent ? `${sheet.miscPercent}% ` : ""}Miscellaneous Customer Charges
                (MCC)
              </td>
              <td>{peso(sheet.misc)}</td>
            </tr>
            <tr className={`${styles.strong} ${styles.total}`}>
              <td colSpan={2}>TOTAL NET SELLING PRICE VRA RECEIVABLES</td>
              <td>{peso(sheet.total)}</td>
            </tr>
          </tbody>
        </table>

        <div className={styles.band}>PAYMENT SCHEDULE</div>
        <table className={styles.schedule}>
          <thead>
            <tr>
              <th />
              <th>{months ? `${months} Months Downpayment` : "Payment"}</th>
              <th>Due date</th>
              <th>Amount</th>
              <th>Misc</th>
              <th>Total</th>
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
                      ? "Balance"
                      : row.misc
                        ? "Monthly Downpayment + MCC"
                        : "Monthly Downpayment"}
                </td>
                <td>{due(row.dueOn)}</td>
                <td>{peso(row.price)}</td>
                <td>{row.misc ? peso(row.misc) : ""}</td>
                <td>{peso(row.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td />
              <td>Total</td>
              <td />
              <td>{peso(totals.price)}</td>
              <td>{peso(totals.misc)}</td>
              <td>{peso(totals.total)}</td>
            </tr>
          </tfoot>
        </table>
      </article>
    </PageContainer>
  );
}
