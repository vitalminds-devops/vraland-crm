import { ButtonLink } from "@/components/ui/button";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { cn } from "@/lib/utils/cn";
import type { listBilling } from "../queries/billing.queries";
import { amount, billStatusBadge, paidShare, sumAmounts } from "../lib/format";

type BillingRow = Awaited<ReturnType<typeof listBilling>>["rows"][number];

/** Contact, opportunity, unit, assigned to, paid, balance, then actions; one grid so every row lines up. */
const tableGrid =
  "md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_auto] md:gap-x-6";
/** A header, row or footer that takes its columns from the table grid. */
const subgridRow = "md:col-span-full md:grid md:grid-cols-subgrid";

export function BillingTable({
  rows,
  canManage,
  paged,
}: {
  rows: BillingRow[];
  canManage: boolean;
  /** More pages exist, so the footer totals cover only this page. */
  paged: boolean;
}) {
  const lines = rows.map((row) => {
    const total = row.total === null ? null : Number(row.total);
    return {
      row,
      total,
      remaining: total === null ? null : Math.max(0, total - Number(row.paid)),
    };
  });
  const billed = lines.filter((line) => line.total !== null);

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-card", tableGrid)}>
      <div
        aria-hidden="true"
        className={cn(
          "hidden border-b border-border bg-muted/30 px-5 py-2.5 text-[12.5px] font-medium text-muted-foreground",
          subgridRow,
        )}
      >
        <span>Contact</span>
        <span>Opportunity</span>
        <span>Unit or parking</span>
        <span>Assigned to</span>
        <span className="text-right">Paid (₱)</span>
        <span className="text-right">Balance (₱)</span>
        <span />
      </div>
      <ul aria-label="Bills" className={cn("divide-y divide-border", subgridRow)}>
        {lines.map(({ row, total, remaining }) => {
          const name = row.contactId
            ? formatContactName({ firstName: row.firstName ?? "", lastName: row.lastName ?? "" })
            : row.title;
          const units =
            row.unitLabel ??
            ([row.unitCode, row.developmentName].filter(Boolean).join(" · ") || null);
          // Several units are saved as "A + B"; show the first and a count, full text on hover.
          const [firstUnit, ...moreUnits] = units?.split(" + ") ?? [];
          const status = billStatusBadge[row.status].label;
          const agent = [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" ");
          const creates = canManage && row.status === "unbilled";
          return (
            <li
              key={row.dealId}
              className={cn(
                "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 text-[13px] transition-colors hover:bg-muted/30 md:px-5",
                subgridRow,
              )}
            >
              <div className="min-w-0 basis-full md:basis-auto">
                <p className="truncate text-sm font-semibold" title={name}>
                  {name}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {row.status === "partial" && total
                    ? `${status} · ${paidShare(row.paid, total)}`
                    : status}
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-medium tabular-nums">{row.dealCode}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground" title={row.stageName}>
                  {row.stageName}
                </p>
              </div>
              <div className="min-w-0" title={units ?? undefined}>
                <p className="truncate">{firstUnit ?? "Nothing selected"}</p>
                {moreUnits.length > 0 && (
                  <p className="mt-0.5 text-xs text-muted-foreground">+{moreUnits.length} more</p>
                )}
              </div>
              <p
                className="min-w-0 truncate text-muted-foreground max-md:basis-full max-md:text-xs"
                title={agent || undefined}
              >
                <span className="md:hidden">Assigned to </span>
                {agent || "—"}
              </p>
              <div className="min-w-0 text-right tabular-nums max-md:basis-[calc(50%-0.5rem)] max-md:text-left">
                <span className="text-xs text-muted-foreground md:hidden">Paid </span>
                {total === null ? (
                  <span className="text-muted-foreground">Not billed yet</span>
                ) : (
                  <>
                    <span className="font-medium">{amount(row.paid)}</span>
                    <span
                      aria-hidden="true"
                      className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted"
                    >
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          remaining === 0 ? "bg-emerald-500" : "bg-foreground/70",
                        )}
                        style={{
                          width: `${total > 0 ? Math.min(100, (Number(row.paid) / total) * 100) : 0}%`,
                        }}
                      />
                    </span>
                  </>
                )}
              </div>
              <div className="min-w-0 text-right tabular-nums max-md:text-left">
                <span className="text-xs text-muted-foreground md:hidden">Balance </span>
                {remaining === null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className={remaining > 0 ? "font-semibold" : "text-muted-foreground"}>
                    {amount(remaining)}
                  </span>
                )}
              </div>
              <div className="ml-auto flex items-center gap-2 md:ml-0">
                <ButtonLink
                  href={`/billing/${row.dealId}`}
                  variant={creates ? "primary" : "secondary"}
                  size="md"
                  aria-label={`${creates ? "Create the bill" : "Open the bill"} for ${name}`}
                >
                  {creates ? "Create bill" : "Open"}
                </ButtonLink>
              </div>
            </li>
          );
        })}
      </ul>
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border bg-muted/30 px-4 py-3 text-[13px] tabular-nums md:px-5",
          subgridRow,
        )}
      >
        <span className="text-muted-foreground md:col-span-4">
          {rows.length.toLocaleString()} {rows.length === 1 ? "opportunity" : "opportunities"}
          {paged && " on this page"}
        </span>
        <span className="text-right text-muted-foreground max-md:ml-auto">
          <span className="md:hidden">Paid </span>
          {amount(sumAmounts(billed.map((line) => line.row.paid)))}
        </span>
        <span className="text-right font-semibold">
          <span className="font-normal text-muted-foreground md:hidden">Balance </span>
          {amount(sumAmounts(billed.map((line) => line.remaining)))}
        </span>
      </div>
    </div>
  );
}
