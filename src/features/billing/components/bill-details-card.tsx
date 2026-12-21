import Link from "next/link";
import { type LucideIcon, Building2, LayoutGrid, MapPin, UserRound, Users } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";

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

/** Who and what the bill is for. */
export function BillDetailsCard({ bill, figures }: { bill: DealBill; figures: BillFigures }) {
  const { leadName, items, unitLabel, address } = figures;
  return (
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
          <Detail icon={LayoutGrid} label={figures.itemsHeading}>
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
          {figures.broker}
        </Detail>
        {address && (
          <Detail icon={MapPin} label="Address">
            {address}
          </Detail>
        )}
      </dl>
    </Panel>
  );
}
