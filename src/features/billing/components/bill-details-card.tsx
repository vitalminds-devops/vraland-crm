import { Panel } from "@/components/ui/panel";
import type { BillFigures } from "../lib/bill-figures";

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
    <div className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-muted-foreground sm:w-28">
        {label}
        {hint && <span className="block text-[12px]">{hint}</span>}
      </dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

/** What the bill sells, its team lead and the contact's address; the header names the rest. */
export function BillDetailsCard({ figures }: { figures: BillFigures }) {
  const { items, unitLabel, addressLines } = figures;
  return (
    <Panel title="Details" flush>
      <dl className="divide-y divide-border/40 text-[13px]">
        {(items.length > 0 || unitLabel) && (
          <Detail label={figures.itemsHeading} hint={figures.itemsCount || undefined}>
            {items.length ? (
              <ul className="space-y-1.5">
                {items.map((item) => (
                  <li key={item.key}>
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
        <Detail label="Assigned to">{figures.broker}</Detail>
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
