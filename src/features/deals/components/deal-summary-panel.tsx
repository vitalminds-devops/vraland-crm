import { Panel } from "@/components/ui/panel";
import { formatAmount } from "@/lib/utils/money";
import type { DealPageData } from "./deal-page-types";

const money = (v: string | null, c: string) => (v ? formatAmount(v, c) : null);

function date(value: string | null): string | null {
  return value
    ? new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(
        new Date(value),
      )
    : null;
}

/** One key figure in the strip. */
function Figure({
  label,
  value,
  parts,
}: {
  label: string;
  value: string | null;
  /** How the value splits, one muted line each: label left, amount right. */
  parts?: [label: string, amount: string | null][] | null;
}) {
  return (
    <div className="px-4 py-3">
      <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[18px] leading-tight font-semibold tabular-nums">
        {value || <span className="font-normal text-muted-foreground/60">—</span>}
      </dd>
      {parts && (
        <dd className="mt-1.5 grid max-w-64 gap-0.5 text-[12.5px] text-muted-foreground tabular-nums">
          {parts.map(([part, amount]) => (
            <span key={part} className="flex justify-between gap-4">
              <span>{part}</span>
              <span>{amount}</span>
            </span>
          ))}
        </dd>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[13px]">{value}</dd>
    </div>
  );
}

/** Value and commission as figures, then the dates and any loss. */
export function DealSummaryPanel({ data }: { data: DealPageData }) {
  const d = data.deal;
  const closes = [d.expectedCloseDate, d.actualCloseDate, data.lostReasonName].some(Boolean);
  return (
    <Panel title="Summary" flush>
      <dl className="grid divide-y divide-border/40 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <Figure
          label="Value"
          value={money(d.amount, d.currency)}
          parts={
            data.valueSplit && [
              ["Units", money(data.valueSplit.units, d.currency)],
              ["Parking", money(data.valueSplit.parking, d.currency)],
            ]
          }
        />
        <Figure label="Expected commission" value={money(d.expectedCommission, d.currency)} />
      </dl>
      {closes && (
        <dl className="grid gap-x-6 gap-y-4 border-t border-border/40 p-4 sm:grid-cols-3">
          <Info label="Expected close" value={date(d.expectedCloseDate)} />
          <Info label="Actual close" value={date(d.actualCloseDate)} />
          {data.lostReasonName && <Info label="Loss reason" value={data.lostReasonName} />}
        </dl>
      )}
      {d.lostNotes && (
        <p className="border-t border-border/40 px-4 py-3 text-[13px] text-muted-foreground">
          {d.lostNotes}
        </p>
      )}
    </Panel>
  );
}
