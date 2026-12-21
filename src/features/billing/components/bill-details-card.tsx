import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import type { BillFigures, DealBill } from "../lib/bill-figures";

/** One detail: a fixed label column, so values line up; label over value on a phone. */
function Detail({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-muted-foreground sm:w-32">
        {label}
        {hint && <span className="block text-[12px]">{hint}</span>}
      </dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

/** Who and what the bill is for. */
export function BillDetailsCard({ bill, figures }: { bill: DealBill; figures: BillFigures }) {
  const { leadName, items, unitLabel, addressLines } = figures;
  return (
    <Panel title="Details" flush>
      <dl className="divide-y divide-border/40 text-[13px]">
        <Detail label="Contact">
          {bill.contactId ? (
            <Link
              href={`/contacts/${bill.contactId}`}
              className="font-medium underline underline-offset-2 hover:text-primary"
            >
              {leadName}
            </Link>
          ) : (
            leadName
          )}
        </Detail>
        {(bill.propertyTitle || bill.developmentName) && (
          <Detail label="Development">
            <span className="font-medium">{bill.developmentName}</span>
            {bill.propertyTitle && bill.propertyTitle !== bill.developmentName && (
              <span className="block text-muted-foreground">{bill.propertyTitle}</span>
            )}
          </Detail>
        )}
        {(items.length > 0 || unitLabel) && (
          <Detail label={figures.itemsHeading} hint={figures.itemsCount || undefined}>
            {items.length ? (
              <ul className="divide-y divide-border/40">
                {items.map((item) => (
                  <li key={item.key} className="py-1.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 font-semibold">{item.label}</span>
                      <span className="shrink-0 text-[12px] text-muted-foreground">
                        {item.kind}
                      </span>
                    </div>
                    {item.houseImprovement && (
                      <span className="block text-[12px] text-muted-foreground">
                        + House improvement
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <span className="whitespace-pre-line">{unitLabel}</span>
            )}
          </Detail>
        )}
        <Detail label="Team lead">{figures.broker}</Detail>
        {addressLines.length > 0 && (
          <Detail label="Address">
            {addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </Detail>
        )}
      </dl>
    </Panel>
  );
}
