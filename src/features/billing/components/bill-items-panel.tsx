import type { ReactNode } from "react";
import { FigureTable, type FigureRow } from "@/components/common/figure-table";
import { Panel } from "@/components/ui/panel";
import { lineTotals } from "../lib/bill-lines";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { peso } from "../lib/format";
import type { quotedTerms } from "../lib/quoted-terms";
import { lineVat } from "../lib/vat";
import { BillForm, EditBillButton } from "./bill-form";

/** Each kind's colour, as Edit bill tags its lines. */
const kindAccent: Record<string, FigureRow["accent"]> = {
  Units: "violet",
  "House improvement": "amber",
  Parking: "sky",
};

const money = (amount: number) => (amount ? peso(amount) : null);

/**
 * The Bill as a table: each line's price, VAT, MCC and what it comes to (after its share of the
 * discount), with its type and terms under it; a subtotal per kind, then the totals.
 */
function billRows(bill: DealBill, figures: BillFigures): FigureRow[] {
  const { groups, discount, rates, miscRate, shortLabel } = figures;
  const parts = lineTotals(bill.lines, bill.reservationDiscount);
  const partOf = (line: DealBill["lines"][number]) => parts[bill.lines.indexOf(line)];
  const termsOf = new Map(bill.sections.map((section) => [section.id, section]));
  return [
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
      values: [
        peso(figures.netPrice),
        money(figures.vat),
        money(figures.miscFee),
        peso(bill.total),
      ],
    },
  ];
}

/** The saved bill's items with Edit bill, the Create bill form before one exists, or a note. */
export function BillItemsPanel({
  bill,
  figures,
  addUnit,
}: {
  bill: DealBill;
  figures: BillFigures;
  /** Add or change unit, when the viewer may. */
  addUnit: ReactNode;
}) {
  const initial = {
    lines: bill.lines,
    reservationDiscount:
      bill.reservationDiscount && Number(bill.reservationDiscount) ? bill.reservationDiscount : "",
    notes: bill.notes ?? "",
    applicantDetails: bill.applicantDetails,
    applicantAsOf: bill.applicantAsOf,
    houseImprovementToAdd: bill.houseImprovementToAdd,
  };
  if (bill.billId)
    return (
      <Panel
        title="Bill"
        meta={bill.lines.length > 1 ? `${bill.lines.length} items` : undefined}
        actions={
          bill.canManage && (
            <EditBillButton
              key={figures.linesKey}
              addUnit={addUnit}
              dealId={bill.dealId}
              initial={initial}
              priceLocked={bill.dealStatus === "won"}
            />
          )
        }
        flush
      >
        <FigureTable
          label="Bill"
          columns={["Price", "VAT", "MCC", "Total"]}
          rows={billRows(bill, figures)}
        />
        {bill.notes && (
          <p className="border-t border-border/40 px-4 py-2.5 text-[12.5px] text-muted-foreground">
            {bill.notes}
          </p>
        )}
      </Panel>
    );
  if (bill.canManage)
    return (
      <Panel title="Create bill">
        <p className="mb-4 text-[12.5px] text-muted-foreground">Billed to {figures.broker}.</p>
        <BillForm key={figures.linesKey} addUnit={addUnit} dealId={bill.dealId} initial={initial} />
      </Panel>
    );
  return (
    <Panel title="Bill">
      <p className="text-center text-[13px] text-muted-foreground">No bill yet.</p>
    </Panel>
  );
}

/** What the opportunity was quoted, per kind. */
export function QuotedTermsPanel({ quoted }: { quoted: ReturnType<typeof quotedTerms> }) {
  return (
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
  );
}
