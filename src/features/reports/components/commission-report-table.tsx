import { ChevronRight, Percent } from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils/cn";
import { COMMISSION_INSTALLMENTS } from "../lib/commission-release";
import type { CommissionReport } from "../queries/commission-report.queries";

type Person = CommissionReport["people"][number];
type Record = Person["records"][number];

const peso = (value: number) =>
  value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const total = (records: readonly Record[], pick: (record: Record) => number) =>
  records.reduce((sum, record) => sum + pick(record), 0);
const personColumns = "sm:grid-cols-[minmax(0,1fr)_repeat(4,7.5rem)_1rem]";

/** One row per person, opened with › for their own record of each sale and its release. */
export function CommissionReportTable({
  people,
  action,
}: {
  people: readonly Person[];
  /** Shown at the right of the header, such as Recalculate all. */
  action?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="commission-results"
      className="overflow-hidden rounded-xl border border-border/60 bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-baseline gap-2">
          <h2 id="commission-results" className="text-[14px] font-semibold">
            Results
          </h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {people.length.toLocaleString()} {people.length === 1 ? "person" : "people"}
          </span>
        </div>
        {action}
      </div>
      {people.length ? (
        <>
          <div
            aria-hidden="true"
            className={cn(
              "hidden gap-4 border-b border-border/60 px-5 py-2.5 text-right text-xs text-muted-foreground sm:grid",
              personColumns,
            )}
          >
            <span className="text-left">Person</span>
            <span>Commission ₱</span>
            <span>Released ₱</span>
            <span>Net of tax ₱</span>
            <span>Pending ₱</span>
            <span />
          </div>
          <ol className="divide-y divide-border/40">
            {people.map((person) => (
              <li key={person.userId} className="print:break-inside-avoid">
                <details className="group">
                  <summary
                    className={cn(
                      "grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_1rem] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden",
                      personColumns,
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold">
                        {person.name}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {person.records.length} {person.records.length === 1 ? "sale" : "sales"}
                      </span>
                    </span>
                    <dl className="col-start-1 row-start-2 flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums sm:contents sm:text-[13px]">
                      <Figure
                        label="Commission"
                        value={total(person.records, (r) => r.commission + r.incentive)}
                      />
                      <Figure label="Released" value={total(person.records, (r) => r.released)} />
                      <Figure
                        label="Net of tax"
                        value={total(person.records, (r) => r.net)}
                        strong
                      />
                      <Figure label="Pending" value={total(person.records, (r) => r.pending)} />
                    </dl>
                    <ChevronRight
                      aria-hidden="true"
                      className="col-start-2 row-span-2 row-start-1 size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none sm:col-start-auto sm:row-span-1"
                    />
                  </summary>
                  <ul className="divide-y divide-border/40 border-t border-border/40 bg-muted/20">
                    {person.records.map((record) => (
                      <li key={record.dealId} className="px-4 py-3 sm:px-5">
                        <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                          <span className="font-medium">{record.dealCode}</span>
                          {record.units && <span className="font-medium">Unit {record.units}</span>}
                          <span className="text-muted-foreground">
                            {record.title} · {record.roleName} ·{" "}
                            {record.reserved
                              ? `reserved ${record.wonOn} · expected, not recorded yet`
                              : `won ${record.wonOn}`}
                          </span>
                        </p>
                        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums sm:grid-cols-4 lg:grid-cols-8">
                          <Detail label="Price" value={peso(record.base)} />
                          <Detail label="Rate" value={`${record.rate}%`} />
                          <Detail label="Commission" value={peso(record.commission)} />
                          <Detail
                            label={`Installments ${record.installmentsReleased}/${COMMISSION_INSTALLMENTS}`}
                            value={`${peso(record.perInstallment)} each`}
                          />
                          <Detail
                            label={record.turnoverReleased ? "Turnover · released" : "Turnover"}
                            value={peso(record.turnover)}
                          />
                          <Detail label="Incentive" value={peso(record.incentive)} />
                          <Detail label="Tax 10%" value={peso(record.tax)} />
                          <Detail label="Net released" value={peso(record.net)} />
                        </dl>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <EmptyState
          icon={Percent}
          title="No commissions"
          description="No sales won in this period."
        />
      )}
    </section>
  );
}

function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex gap-1 sm:block sm:text-right">
      <dt className="sm:sr-only">{label}</dt>
      <dd
        className={cn(
          value ? "text-foreground" : "text-muted-foreground/70",
          strong ? "font-semibold" : "sm:font-medium",
        )}
      >
        {peso(value)}
      </dd>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
