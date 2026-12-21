import Link from "next/link";
import {
  CalendarClock,
  CircleCheck,
  ExternalLink,
  Ticket,
  Wallet,
  type LucideIcon,
  Calculator,
  FileText,
  Paperclip,
  UserRound,
  Building2,
  LayoutGrid,
  Users,
  MapPin,
} from "lucide-react";
import { Fragment } from "react";
import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { Button, ButtonLink, buttonVariants } from "@/components/ui/button";
import { DotBadge } from "@/components/ui/dot-badge";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { BillForm, EditBillButton } from "@/features/billing/components/bill-form";
import { WaitingReceipts } from "@/features/billing/components/waiting-receipts";
import { mergedReceiptHref } from "@/features/receipts/lib/receipt";
import { AssignPaymentSelect } from "@/features/billing/components/assign-payment-select";
import { PaymentSchedulePanel } from "@/features/billing/components/payment-schedule-panel";
import { PrintButton } from "@/components/common/print-button";
import {
  RecordPaymentButton,
  RemovePaymentButton,
} from "@/features/billing/components/payment-dialogs";
import { billStatusBadge, calendarDate, peso } from "@/features/billing/lib/format";
import { toCents } from "@/lib/utils/money";
import { getDealBilling } from "@/features/billing/queries/billing.queries";
import {
  paymentClassificationLabels,
  paymentMethodLabels,
} from "@/features/billing/schemas/billing.schema";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling, hasPermission } from "@/lib/permissions/policy";
import { ChangeUnitsButton } from "@/features/deals/components/opportunity-units";
import { getDealCtsHeader } from "@/features/deals/queries/deal-cts.queries";
import { RequirementsPreview } from "@/features/billing/components/requirements-preview";
import { listContactRequirements } from "@/features/contacts/queries/requirement.queries";
import { SignedCtsUpload } from "@/features/billing/components/signed-cts-upload";
import { getSignedCtsDocumentId } from "@/features/billing/queries/signed-cts.queries";
import styles from "./print.module.css";
import { lineTotals, miscRates } from "@/features/billing/lib/bill-lines";
import { monthlyDue } from "@/features/billing/lib/computation-sheet";
import { FigureTable, type FigureRow } from "@/components/common/figure-table";
import { paymentSuggestions } from "@/features/billing/lib/payment-suggestions";
import { quotedTerms } from "@/features/billing/lib/quoted-terms";
import { soldHeading, splitLines } from "@/features/billing/lib/parking-lines";
import { lineVat, vatRates } from "@/features/billing/lib/vat";

// Each payment type gets its own colour and icon in the payments panel.
const paymentLook: Record<string, { icon: LucideIcon; tint: string }> = {
  reservation: { icon: Ticket, tint: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  monthly: { icon: CalendarClock, tint: "bg-blue-500/15 text-blue-700 dark:text-blue-400" },
  full_payment: {
    icon: CircleCheck,
    tint: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  },
};

/** Each kind's tag in Details, coloured as Edit bill tags its lines. */
const kindTag = {
  Unit: "bg-primary/10 text-primary",
  "House improvement": "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  Parking: "bg-sky-500/10 text-sky-800 dark:text-sky-300",
} as const;

/** One detail: a small icon and label, the value under it. */
function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3">
      <dt className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Icon aria-hidden="true" className="size-3.5" />
        {label}
      </dt>
      <dd className="mt-1 font-medium break-words">{children}</dd>
    </div>
  );
}

/** Each kind's colour, as Edit bill tags its lines. */
const kindAccent: Record<string, FigureRow["accent"]> = {
  Units: "violet",
  "House improvement": "amber",
  Parking: "sky",
};

/** A payment's documents as small buttons, easy to see and tap. */
const docButton = buttonVariants({
  variant: "secondary",
  size: "sm",
  className: "h-8 gap-1.5 px-2.5 text-[12.5px]",
});

export default async function DealBillingPage({ params }: { params: Promise<{ dealId: string }> }) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  if (!canViewBilling(context)) redirect("/forbidden");
  const { dealId } = await params;
  const bill = await getDealBilling(dealId);
  if (!bill) notFound();
  const [cts, signedCtsId, requirements] = await Promise.all([
    bill.payments.length && hasPermission(context, "deals.view") ? getDealCtsHeader(dealId) : null,
    getSignedCtsDocumentId(dealId),
    bill.contactId && hasPermission(context, "requirements.view")
      ? listContactRequirements(bill.contactId)
      : [],
  ]);

  // What the opportunity was quoted when its units and parking were chosen, split by kind.
  const quoted = quotedTerms({
    amount: bill.amount,
    parkingAmount: bill.parkingAmount,
    reservationFee: bill.reservationFee,
    parkingReservationFee: bill.parkingReservationFee,
    monthlyAmortization: bill.monthlyAmortization,
    parkingMonthlyAmortization: bill.parkingMonthlyAmortization,
    houseImprovementAmount: bill.houseImprovementAmount,
    // House improvement is billed on its own lines; their figures add to the quote.
    houseImprovement: bill.lines
      .filter((line) => line.houseImprovement)
      .reduce(
        (sum, line) => ({
          price: sum.price + Number(line.unitPrice || 0),
          reservationFee: sum.reservationFee + Number(line.reservationFee || 0),
          monthlyAmortization: sum.monthlyAmortization + Number(line.monthlyAmortization || 0),
        }),
        { price: 0, reservationFee: 0, monthlyAmortization: 0 },
      ),
  });
  const hasQuote = quoted.rows.some(
    (row) => row.price || row.reservationFee || row.monthlyAmortization,
  );

  const applicant = bill.applicantDetails;
  const leadName =
    applicant.firstName || applicant.lastName ? formatContactName(applicant) : bill.title;
  const badge = billStatusBadge[bill.status];
  const balance = Number(bill.total ?? 0) - Number(bill.paid);
  const sellingPrice = bill.lines.reduce((sum, line) => sum + Number(line.unitPrice), 0);
  // Units and parking apart, as the CTS sells the units alone.
  // Units, House improvement and parking each get their own group and subtotal; a bill of one
  // kind lists its lines with no group heading.
  const split = splitLines(bill.lines);
  const sumOf = (lines: typeof bill.lines) =>
    lines.reduce((sum, line) => sum + Number(line.unitPrice || 0), 0);
  const kinds = [
    { name: "Units", lines: split.units.filter((line) => !line.houseImprovement) },
    { name: "House improvement", lines: split.units.filter((line) => line.houseImprovement) },
    { name: "Parking", lines: split.parking },
  ].filter((group) => group.lines.length);
  const groups =
    kinds.length > 1
      ? kinds.map((group) => ({ ...group, total: sumOf(group.lines) }))
      : [{ name: "", lines: bill.lines, total: sellingPrice }];
  const discount = Number(bill.reservationDiscount ?? 0);
  const netPrice = sellingPrice - discount;
  const miscFee = bill.lines.reduce((sum, line) => sum + Number(line.miscellaneousFee), 0);
  const vat = bill.lines.reduce((sum, line) => sum + lineVat(line.unitPrice, line.vatRate), 0);
  const rates = vatRates(bill.lines);
  // Each line's own MCC rate (as VAT shows its rates), not the total over the whole price.
  const miscRate = miscRates(bill.lines);
  const address = applicant.completeAddress;
  // Line labels repeat the project, which already has its own row.
  const shortLabel = (label: string) =>
    label
      .split(" · ")
      .filter((part) => part && part !== bill.developmentName)
      .join(" · ");
  // The bill's units, one per line, or the deal's own unit before a bill exists.
  const unitLabel =
    bill.lines.map((line) => shortLabel(line.unitLabel)).join("\n") ||
    [bill.unitCode, bill.propertyTitle].filter(Boolean).join(" · ");
  const items = bill.lines.map((line, index) => {
    const kind = line.houseImprovement ? "House improvement" : line.parking ? "Parking" : "Unit";
    const label =
      line.unitLabel
        .split(" · ")
        .filter(
          (part) =>
            part &&
            part !== bill.developmentName &&
            part !== bill.propertyTitle &&
            part !== "House improvement",
        )
        .join(" · ") || line.unitLabel;
    return { key: line.id ?? String(index), kind, label } as const;
  });
  // Named by what the bill sells, so parking alone never reads "Unit".
  const hasUnits = split.units.length > 0 || (!bill.lines.length && Boolean(bill.unitCode));
  const hasParkingLines = split.parking.length > 0 || Number(bill.parkingAmount) > 0;
  const itemsHeading = soldHeading(hasUnits, hasParkingLines, bill.lines.length > 1);
  // The whole bill's monthly amount, in cents: every unit's, parking slot's and House
  // improvement's, not only the units' quoted figure, with the MCC when it is paid monthly.
  const monthlyTotal = bill.sections.length
    ? bill.sections.reduce((sum, section) => sum + monthlyDue(section), 0)
    : (toCents(bill.monthlyAmortization) ?? 0);
  const total = Number(bill.total ?? 0);
  const paidPercent = total > 0 ? Math.min(100, (Number(bill.paid) / total) * 100) : 0;
  const billInitial = {
    lines: bill.lines,
    reservationDiscount:
      bill.reservationDiscount && Number(bill.reservationDiscount) ? bill.reservationDiscount : "",
    notes: bill.notes ?? "",
    applicantDetails: bill.applicantDetails,
    applicantAsOf: bill.applicantAsOf,
    houseImprovementToAdd: bill.houseImprovementToAdd,
  };
  // Add or change unit, as on the opportunity: it needs the same rights, on an open opportunity.
  const addUnit = bill.canManage &&
    hasPermission(context, "deals.change_stage") &&
    hasPermission(context, "deals.update") &&
    bill.dealStatus === "open" && <ChangeUnitsButton dealId={bill.dealId} />;
  // Payments come oldest first.
  const latestPayment = bill.payments.at(-1);
  const latestReservation = bill.payments.findLast(
    (payment) => payment.classification === "reservation",
  );
  // Remounted when Add or change unit re-bills, so the form shows the new lines.
  const linesKey = bill.lines.map((line) => line.id ?? line.unitLabel).join();
  const broker = bill.brokerFirstName
    ? `${bill.brokerFirstName} ${bill.brokerLastName}`
    : "No team lead";
  // A lost or cancelled deal takes no payments; reopen it first.
  const canRecord =
    bill.canManage &&
    Boolean(bill.billId) &&
    balance > 0 &&
    bill.dealStatus !== "lost" &&
    bill.dealStatus !== "cancelled";
  const paidLabel = paidPercent > 0 && paidPercent < 1 ? "<1" : String(Math.round(paidPercent));
  // The Bill as a table: each line's price, VAT, MCC and what it comes to (after its share of
  // the discount), with its type and terms under it; a subtotal per kind, then the totals.
  const parts = lineTotals(bill.lines, bill.reservationDiscount);
  const partOf = (line: (typeof bill.lines)[number]) => parts[bill.lines.indexOf(line)];
  const termsOf = new Map(bill.sections.map((section) => [section.id, section]));
  const money = (amount: number) => (amount ? peso(amount) : null);
  const billRows: FigureRow[] = [
    ...groups.flatMap((group) => {
      const lineVats = group.lines.map((line) => lineVat(line.unitPrice, line.vatRate));
      const subtotal = (pick: (line: (typeof group.lines)[number], index: number) => number) =>
        group.lines.reduce((sum, line, index) => sum + pick(line, index), 0);
      return [
        ...(group.name
          ? [
              {
                key: `${group.name}-group`,
                tone: "group" as const,
                label: group.name,
                accent: kindAccent[group.name],
              },
            ]
          : []),
        ...group.lines.map((line, index) => {
          const terms = line.id ? termsOf.get(line.id) : undefined;
          const label = shortLabel(line.unitLabel);
          // Its type as a tag (unless the name already says it), then its terms, each kept whole.
          const type = line.unitType && !label.includes(line.unitType) ? line.unitType : null;
          const reservation = terms?.reservationFee ? Number(terms.reservationFee) : 0;
          const monthly = terms?.monthlyAmortization ? Number(terms.monthlyAmortization) : 0;
          return {
            key: line.id ?? `${group.name}-${index}`,
            label,
            detail:
              type || reservation || monthly ? (
                <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {type && (
                    <span className="rounded bg-muted px-1.5 py-px text-[11.5px] font-medium text-foreground/80">
                      {type}
                    </span>
                  )}
                  {reservation > 0 && (
                    <span className="whitespace-nowrap">Reservation {peso(reservation)}</span>
                  )}
                  {monthly > 0 && (
                    <span className="whitespace-nowrap">Monthly {peso(monthly)}</span>
                  )}
                </span>
              ) : undefined,
            values: [
              peso(line.unitPrice),
              money(lineVats[index]),
              money(Number(line.miscellaneousFee) || 0),
              peso((partOf(line)?.total ?? 0) / 100),
            ],
          };
        }),
        ...(group.name
          ? [
              {
                key: `${group.name}-subtotal`,
                tone: "subtotal" as const,
                accent: kindAccent[group.name],
                label: `${group.name} subtotal`,
                values: [
                  peso(group.total),
                  money(subtotal((_, index) => lineVats[index])),
                  money(subtotal((line) => Number(line.miscellaneousFee) || 0)),
                  peso(subtotal((line) => partOf(line)?.total ?? 0) / 100),
                ],
              },
            ]
          : []),
      ];
    }),
    ...(discount > 0
      ? [
          {
            key: "discount",
            label: "Reservation discount",
            detail: "Shared by the lines, by price",
            values: [`−${peso(discount)}`, undefined, undefined, `−${peso(discount)}`],
          },
        ]
      : []),
    {
      key: "total",
      tone: "total",
      label: "Total",
      detail:
        [rates && `VAT ${rates}`, miscRate && `MCC ${miscRate}`].filter(Boolean).join(" · ") ||
        undefined,
      values: [peso(netPrice), money(vat), money(miscFee), peso(bill.total)],
    },
  ];
  const sections = bill.sections.map((section) => ({
    ...section,
    label: shortLabel(section.label),
  }));
  const sectionLabel = new Map(sections.map((section) => [section.id, section.label]));
  // What Record payment offers: each unit or parking slot that still owes something.
  const payable = sections.flatMap((section) => {
    const owed = Number(section.total) - Number(section.paid);
    if (owed <= 0) return [];
    return [
      {
        id: section.id,
        billId: bill.billId!,
        billItemId: section.id,
        label: `${section.label} · ${peso(owed)}`,
        balance: String(owed),
        suggested: paymentSuggestions({
          reservationFee: section.reservationFee,
          monthlyAmortization: section.monthlyAmortization,
          balance: owed,
          payments: bill.payments.filter((payment) => payment.billItemId === section.id),
        }),
      },
    ];
  });

  return (
    <PageContainer className={`max-w-6xl ${bill.billId ? styles.bill : ""}`}>
      <div className="print:hidden">
        <PageHeader
          title={leadName}
          description={`${bill.dealCode} · ${bill.stageName}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canRecord && (
                <RecordPaymentButton
                  billId={bill.sections.length ? undefined : bill.billId!}
                  balance={String(balance)}
                  suggested={paymentSuggestions({
                    reservationFee: bill.reservationFee,
                    monthlyAmortization: bill.monthlyAmortization,
                    balance,
                    payments: bill.payments,
                  })}
                  // Each unit and parking slot is paid on its own.
                  bills={bill.sections.length ? payable : undefined}
                  pick={
                    !split.parking.length
                      ? "Unit"
                      : split.units.length
                        ? "Unit or parking"
                        : "Parking"
                  }
                />
              )}
              {bill.billId && <PrintButton label="Print bill" />}
              {bill.billId && (
                <ButtonLink
                  href={`/billing/${bill.dealId}/computation`}
                  variant="secondary"
                  className="gap-2"
                >
                  <Calculator aria-hidden="true" className="size-4" />
                  Computation sheet
                </ButtonLink>
              )}
              {/* The latest AR and LOI, with the lines paid with them that day merged in. */}
              {latestPayment && (
                <ButtonLink
                  href={mergedReceiptHref(latestPayment, bill.payments)}
                  variant="secondary"
                  className="gap-2"
                >
                  <FileText aria-hidden="true" className="size-4" />
                  AR
                </ButtonLink>
              )}
              {latestReservation && (
                <ButtonLink
                  href={mergedReceiptHref(latestReservation, bill.payments, "loi")}
                  variant="secondary"
                  className="gap-2"
                >
                  <FileText aria-hidden="true" className="size-4" />
                  LOI
                </ButtonLink>
              )}
              <ButtonLink href={`/deals/${bill.dealId}`} variant="secondary" className="gap-2">
                <ExternalLink aria-hidden="true" className="size-4" />
                View opportunity
              </ButtonLink>
              <BackButton fallbackHref="/billing" label="Back to billing" />
            </div>
          }
        />
      </div>
      {bill.billId && (
        <article
          className={`hidden print:block ${styles.statement}`}
          aria-label="Printable billing statement"
        >
          <header className={styles.letterhead}>
            <div className={styles.brand}>
              <Image
                src="/images/vra_logo.png"
                alt="VRA Land logo"
                width={64}
                height={80}
                unoptimized
                loading="eager"
              />
              <div>
                <p className={styles.company}>VRA Land Inc.</p>
                <p>Real Estate</p>
              </div>
            </div>
            <div className={styles.reference}>
              <h1>Billing statement</h1>
              <p>{bill.dealCode}</p>
              <p>
                {bill.stageName} · {badge.label}
              </p>
            </div>
          </header>
          <section className={styles.customer} aria-label="Contact and property details">
            <div>
              <h2>Contact</h2>
              <p className={styles.customerName}>{leadName}</p>
              {address && <p>{address}</p>}
            </div>
            <dl>
              <div>
                <dt>Development</dt>
                <dd>{bill.developmentName || "—"}</dd>
              </div>
              <div>
                <dt>Team lead</dt>
                <dd>{broker}</dd>
              </div>
            </dl>
          </section>
          <section aria-label="Itemized charges">
            <h2>Bill items</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Amount (PHP)</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Fragment key={group.name}>
                    {group.name && (
                      <tr>
                        <th scope="rowgroup" colSpan={2} style={{ textAlign: "left" }}>
                          {group.name}
                        </th>
                      </tr>
                    )}
                    {group.lines.map((line, index) => (
                      <tr key={index}>
                        <td>{shortLabel(line.unitLabel)}</td>
                        <td>{peso(line.unitPrice)}</td>
                      </tr>
                    ))}
                    {group.name && (
                      <tr style={{ fontWeight: 600 }}>
                        <td>{group.name} subtotal</td>
                        <td>{peso(group.total)}</td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </section>
          <div className={styles.settlement}>
            <div>
              {hasQuote && (
                <section className={styles.terms}>
                  <h2>Quoted prices and fees</h2>
                  <dl>
                    {quoted.rows.flatMap((row) => [
                      <div key={`${row.label}-price`}>
                        <dt>{row.label === "Total" ? "Total price" : `${row.label} price`}</dt>
                        <dd>{peso(row.price)}</dd>
                      </div>,
                      <div key={`${row.label}-fee`}>
                        <dt>
                          {row.label === "Total"
                            ? "Total reservation fee"
                            : `${row.label === "Units" ? "Unit" : row.label} reservation fee`}
                        </dt>
                        <dd>{peso(row.reservationFee)}</dd>
                      </div>,
                      <div key={`${row.label}-monthly`}>
                        <dt>
                          {row.label === "Total"
                            ? "Total monthly amortization"
                            : `${row.label === "Units" ? "Unit" : row.label} monthly amortization`}
                        </dt>
                        <dd>{peso(row.monthlyAmortization)}</dd>
                      </div>,
                    ])}
                  </dl>
                </section>
              )}
              {bill.notes && (
                <section className={styles.notes}>
                  <h2>Notes</h2>
                  <p>{bill.notes}</p>
                </section>
              )}
            </div>
            <dl className={styles.totals}>
              {/* Split only when the bill sells both; parking alone is the selling price. */}
              {split.parking.length > 0 && split.units.length > 0 && (
                <>
                  <div>
                    <dt>Units</dt>
                    <dd>{peso(split.unitsTotal / 100)}</dd>
                  </div>
                  <div>
                    <dt>Parking</dt>
                    <dd>{peso(split.parkingTotal / 100)}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>Selling price</dt>
                <dd>{peso(sellingPrice)}</dd>
              </div>
              {discount > 0 && (
                <>
                  <div>
                    <dt>Reservation discount</dt>
                    <dd>−{peso(discount)}</dd>
                  </div>
                  <div>
                    <dt>Net selling price</dt>
                    <dd>{peso(netPrice)}</dd>
                  </div>
                </>
              )}
              {vat > 0 && (
                <div>
                  <dt>VAT{rates ? ` (${rates})` : ""}</dt>
                  <dd>{peso(vat)}</dd>
                </div>
              )}
              <div>
                <dt>Miscellaneous fee{miscRate ? ` (${miscRate})` : ""}</dt>
                <dd>{peso(miscFee)}</dd>
              </div>
              <div className={styles.billTotal}>
                <dt>Bill total</dt>
                <dd>{peso(bill.total)}</dd>
              </div>
              <div>
                <dt>Paid to date</dt>
                <dd>{peso(bill.paid)}</dd>
              </div>
              <div className={styles.balance}>
                <dt>Remaining balance</dt>
                <dd>{peso(balance)}</dd>
              </div>
            </dl>
          </div>
          <section className={styles.payments}>
            <h2>Payment history</h2>
            {bill.payments.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Payment</th>
                    <th scope="col">Method</th>
                    <th scope="col">Invoice no.</th>
                    <th scope="col">Amount (PHP)</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{calendarDate(payment.paidOn)}</td>
                      <td>
                        {paymentClassificationLabels[
                          payment.classification as keyof typeof paymentClassificationLabels
                        ] ?? payment.classification}
                        {payment.notes && <small>{payment.notes}</small>}
                      </td>
                      <td>
                        {paymentMethodLabels[payment.method as keyof typeof paymentMethodLabels] ??
                          payment.method}
                      </td>
                      <td>{payment.referenceNo || "—"}</td>
                      <td>{peso(payment.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>No payments recorded yet.</p>
            )}
          </section>
          <footer className={styles.statementFooter}>
            <span>VRA Land Inc.</span>
            <span>{bill.dealCode} · All amounts in Philippine pesos (PHP)</span>
          </footer>
        </article>
      )}

      <div className="mt-2 space-y-4 print:hidden">
        {bill.billId && (
          <Panel
            title="Balance"
            actions={<DotBadge tone={badge.tone}>{badge.label}</DotBadge>}
            flush
          >
            <dl className="grid grid-cols-2 divide-border/40 sm:grid-cols-4 sm:divide-x">
              {(
                [
                  [
                    "Balance due",
                    peso(balance),
                    balance > 0 ? "" : "text-emerald-700 dark:text-emerald-400",
                  ],
                  ["Paid", peso(bill.paid), "text-emerald-700 dark:text-emerald-400"],
                  ["Bill total", peso(bill.total), ""],
                  ["Monthly amortization", monthlyTotal ? peso(monthlyTotal / 100) : "—", ""],
                ] as const
              ).map(([label, value, tone]) => (
                <div key={label} className="min-w-0 px-4 py-3">
                  <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
                  <dd
                    className={cn("mt-0.5 truncate text-[18px] font-semibold tabular-nums", tone)}
                  >
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex items-center gap-3 border-t border-border/40 px-4 py-2.5">
              <div
                role="progressbar"
                aria-label="Paid"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(paidPercent)}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${paidPercent}%` }}
                />
              </div>
              <span className="text-[12px] text-muted-foreground tabular-nums">
                {paidLabel}% paid
              </span>
            </div>
          </Panel>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">
            {bill.billId ? (
              <Panel
                title="Bill"
                meta={bill.lines.length > 1 ? `${bill.lines.length} items` : undefined}
                actions={
                  bill.canManage && (
                    <EditBillButton
                      key={linesKey}
                      addUnit={addUnit}
                      dealId={bill.dealId}
                      initial={billInitial}
                      priceLocked={bill.dealStatus === "won"}
                    />
                  )
                }
                flush
              >
                <FigureTable
                  label="Bill"
                  columns={["Price", "VAT", "MCC", "Total"]}
                  rows={billRows}
                />
                {bill.notes && (
                  <p className="border-t border-border/40 px-4 py-2.5 text-[12.5px] text-muted-foreground">
                    {bill.notes}
                  </p>
                )}
              </Panel>
            ) : bill.canManage ? (
              <Panel title="Create bill">
                <p className="mb-4 text-[12.5px] text-muted-foreground">Billed to {broker}.</p>
                <BillForm
                  key={linesKey}
                  addUnit={addUnit}
                  dealId={bill.dealId}
                  initial={billInitial}
                />
              </Panel>
            ) : (
              <Panel title="Bill">
                <p className="text-center text-[13px] text-muted-foreground">No bill yet.</p>
              </Panel>
            )}

            {sections.map((section) => (
              <PaymentSchedulePanel
                key={section.id}
                dealId={bill.dealId}
                section={section}
                canManage={bill.canManage}
              />
            ))}
          </div>

          <div className="min-w-0 space-y-4">
            {bill.waitingReceipts.length > 0 && (
              <WaitingReceipts
                receipts={bill.waitingReceipts}
                canRecord={bill.canManage && Boolean(bill.billId)}
              />
            )}
            <Panel
              title="Payments"
              meta={bill.payments.length ? String(bill.payments.length) : undefined}
              actions={
                (bill.payments.length > 0 || signedCtsId) && (
                  <SignedCtsUpload
                    dealId={bill.dealId}
                    documentId={hasPermission(context, "documents.view") ? signedCtsId : null}
                    canUpload={bill.canManage && bill.payments.length > 0}
                  />
                )
              }
              flush
            >
              {bill.payments.length ? (
                <ul className="divide-y divide-border/40">
                  {/* Newest first, so the latest payment is on top. */}
                  {[...bill.payments].reverse().map((payment) => {
                    const ctsLine = cts?.lines.find((line) => line.id === payment.billItemId);
                    const look = paymentLook[payment.classification] ?? {
                      icon: Wallet,
                      tint: "bg-muted text-muted-foreground",
                    };
                    return (
                      <li key={payment.id} className="flex items-start gap-3 px-4 py-3">
                        <span
                          className={`grid size-8 shrink-0 place-items-center rounded-full ${look.tint}`}
                        >
                          <look.icon aria-hidden="true" className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-semibold tabular-nums">
                            {peso(payment.amount)}
                          </p>
                          <p className="text-[12px] break-words text-muted-foreground">
                            {[
                              paymentClassificationLabels[
                                payment.classification as keyof typeof paymentClassificationLabels
                              ] ?? payment.classification,
                              paymentMethodLabels[
                                payment.method as keyof typeof paymentMethodLabels
                              ] ?? payment.method,
                              payment.referenceNo && `Invoice no. ${payment.referenceNo}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {payment.notes && (
                            <p className="mt-0.5 text-[12px] text-muted-foreground">
                              {payment.notes}
                            </p>
                          )}
                          {sections.length > 0 &&
                            (payment.billItemId && sectionLabel.has(payment.billItemId) ? (
                              <p className="mt-0.5 text-[12px] font-medium">
                                {sectionLabel.get(payment.billItemId)}
                              </p>
                            ) : (
                              <>
                                <p className="mt-0.5 text-[12px] font-medium text-amber-700 dark:text-amber-400">
                                  Not assigned
                                </p>
                                {bill.canManage && (
                                  <AssignPaymentSelect paymentId={payment.id} lines={sections} />
                                )}
                              </>
                            ))}
                          {/* Every payment has its AR, filled from it; a reservation also its LOI. */}
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <Link
                              href={mergedReceiptHref(payment, bill.payments)}
                              className={docButton}
                            >
                              <FileText aria-hidden="true" className="size-3.5" />
                              AR
                            </Link>
                            {payment.classification === "reservation" && (
                              <Link
                                href={mergedReceiptHref(payment, bill.payments, "loi")}
                                className={docButton}
                              >
                                <FileText aria-hidden="true" className="size-3.5" />
                                LOI
                              </Link>
                            )}
                            {ctsLine ? (
                              <Link
                                href={`/deals/${bill.dealId}/cts?line=${ctsLine.id}`}
                                className={docButton}
                                prefetch={false}
                                title="Generate from this line's current bill values and payment schedule"
                              >
                                <FileText aria-hidden="true" className="size-3.5" />
                                Generate CTS
                              </Link>
                            ) : cts?.lines.length ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                className={docButton}
                                disabled
                                title="Assign this payment to an eligible bill line first"
                              >
                                <FileText aria-hidden="true" className="size-3.5" />
                                Generate CTS
                              </Button>
                            ) : null}
                            {payment.transactionSlipDocumentId && (
                              <a href={`/api/payments/${payment.id}/slip`} className={docButton}>
                                <Paperclip aria-hidden="true" className="size-3.5" />
                                Slip
                              </a>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[12px] text-muted-foreground">
                            {calendarDate(payment.paidOn)}
                          </span>
                          {bill.canManage && (
                            <RemovePaymentButton paymentId={payment.id} amount={payment.amount} />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
                  {bill.billId ? "No payments yet." : "Save the bill first."}
                </p>
              )}
            </Panel>

            {hasQuote && (
              <Panel title="Quoted terms" meta="As agreed on Move to Opportunity" flush>
                <FigureTable
                  label="Quoted terms"
                  columns={["Price", "Reservation", "Monthly"]}
                  rows={quoted.rows.map((row) => ({
                    key: row.label,
                    tone: row.label === "Total" ? ("total" as const) : ("line" as const),
                    label: row.label,
                    values: [
                      row.price ? peso(row.price) : null,
                      row.reservationFee ? peso(row.reservationFee) : null,
                      row.monthlyAmortization ? peso(row.monthlyAmortization) : null,
                    ],
                  }))}
                />
              </Panel>
            )}

            {bill.contactId && requirements.length > 0 && (
              <RequirementsPreview contactId={bill.contactId} requirements={requirements} />
            )}

            <Panel title="Details" flush>
              {/* Label over value, so long names and addresses read left to right. */}
              <dl className="divide-y divide-border/40 text-[13px]">
                <Detail icon={UserRound} label="Contact">
                  {bill.contactId ? (
                    <Link
                      href={`/contacts/${bill.contactId}`}
                      className="hover:text-primary hover:underline"
                    >
                      {leadName}
                    </Link>
                  ) : (
                    leadName
                  )}
                </Detail>
                {(bill.propertyTitle || bill.developmentName) && (
                  <Detail icon={Building2} label="Development">
                    {bill.developmentName}
                    {bill.propertyTitle && bill.propertyTitle !== bill.developmentName && (
                      <span className="block text-[12.5px] font-normal text-muted-foreground">
                        {bill.propertyTitle}
                      </span>
                    )}
                  </Detail>
                )}
                {(items.length > 0 || unitLabel) && (
                  <Detail icon={LayoutGrid} label={itemsHeading}>
                    {items.length ? (
                      <ul className="grid gap-1.5">
                        {items.map((item) => (
                          <li key={item.key} className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[11.5px] font-medium",
                                kindTag[item.kind],
                              )}
                            >
                              {item.kind}
                            </span>
                            <span>{item.label}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      unitLabel
                    )}
                  </Detail>
                )}
                <Detail icon={Users} label="Team lead">
                  {broker}
                </Detail>
                {address && (
                  <Detail icon={MapPin} label="Address">
                    {address}
                  </Detail>
                )}
              </dl>
            </Panel>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
