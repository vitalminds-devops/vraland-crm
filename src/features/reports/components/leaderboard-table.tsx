import { ChevronRight, Users } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils/cn";
import { leaderboardRankLabels, leaderboardRanks, type LeaderboardRank } from "../lib/leaderboard";

type Person = {
  id: string;
  name: string;
  activeLeads: number;
  deals: number;
  closedDeals: number;
  soldUnits: number;
  soldUnitsByType: { type: string; count: number }[];
  salesValue: number;
  collected: number | null;
  payments: number | null;
  commission: number;
  conversionRate: number;
  activities: number;
};

const whole = (value: number) => Math.round(value).toLocaleString("en-PH");

/**
 * The ranked people: one row each with their figures, opened with › for the breakdown. The Rank by
 * links keep the page's filters (`rankHref`).
 */
export function LeaderboardTable({
  people,
  rank,
  canSeeBilling,
  rankHref,
}: {
  people: readonly Person[];
  rank: LeaderboardRank;
  canSeeBilling: boolean;
  rankHref: (rank: LeaderboardRank) => string;
}) {
  const ranks = leaderboardRanks.filter((item) => canSeeBilling || item !== "collected");
  const columns = canSeeBilling
    ? "lg:grid-cols-[2rem_minmax(0,1fr)_4rem_8.5rem_8.5rem_5.5rem_5.5rem_1rem]"
    : "lg:grid-cols-[2rem_minmax(0,1fr)_4rem_8.5rem_5.5rem_1rem]";

  return (
    <section
      aria-labelledby="leaderboard-results"
      className="mt-5 overflow-hidden rounded-xl border border-border/60 bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3 sm:px-5">
        <h2
          id="leaderboard-results"
          className="flex items-baseline gap-2 text-[14px] font-semibold"
        >
          Results
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            {people.length.toLocaleString()} {people.length === 1 ? "person" : "people"}
          </span>
        </h2>
        <nav aria-label="Rank by" className="flex items-center gap-3 print:hidden">
          <span className="text-xs text-muted-foreground">Rank by</span>
          <span className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5">
            {ranks.map((item) => (
              <Link
                key={item}
                href={rankHref(item)}
                scroll={false}
                aria-current={item === rank ? "true" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
                  item === rank && "bg-card text-foreground shadow-sm",
                )}
              >
                {leaderboardRankLabels[item]}
              </Link>
            ))}
          </span>
        </nav>
      </div>
      {people.length ? (
        <>
          <div
            aria-hidden="true"
            className={cn(
              "hidden gap-4 border-b border-border/60 px-5 py-2.5 text-right text-xs text-muted-foreground lg:grid",
              columns,
            )}
          >
            <span className="text-left">#</span>
            <span className="text-left">Person</span>
            <span>Units</span>
            <span>Sales value ₱</span>
            {canSeeBilling && (
              <>
                <span>Collected ₱</span>
                <span>Payments</span>
              </>
            )}
            <span>Activities</span>
            <span />
          </div>
          <ol className="divide-y divide-border/40">
            {people.map((person, index) => (
              <li key={person.id} className="print:break-inside-avoid">
                <details className="group">
                  <summary
                    className={cn(
                      "grid cursor-pointer list-none grid-cols-[2rem_minmax(0,1fr)_1rem] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden",
                      columns,
                    )}
                  >
                    <span
                      aria-label={`Rank ${index + 1}`}
                      className={cn(
                        "text-[13px] tabular-nums",
                        index === 0 ? "font-semibold text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 truncate text-[14px] font-semibold">
                      {person.name}
                    </span>
                    <dl className="col-start-2 row-start-2 flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums lg:contents lg:text-[13px]">
                      <Figure label="Units" value={person.soldUnits} />
                      <Figure label="Sales value" value={person.salesValue} />
                      {canSeeBilling && (
                        <>
                          <Figure label="Collected" value={person.collected ?? 0} />
                          <Figure label="Payments" value={person.payments ?? 0} />
                        </>
                      )}
                      <Figure label="Activities" value={person.activities} />
                    </dl>
                    <ChevronRight
                      aria-hidden="true"
                      className="col-start-3 row-span-2 row-start-1 size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none lg:col-start-auto lg:row-span-1"
                    />
                  </summary>
                  <div className="space-y-3 border-t border-border/40 bg-muted/20 px-4 py-3 sm:px-5 lg:pl-[4.25rem]">
                    <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-5">
                      <Detail label="Active leads" value={person.activeLeads.toLocaleString()} />
                      <Detail label="Opportunities created" value={person.deals.toLocaleString()} />
                      <Detail label="Won" value={person.closedDeals.toLocaleString()} />
                      <Detail label="Won / leads" value={`${person.conversionRate}%`} />
                      <Detail label="Commission ₱" value={whole(person.commission)} />
                    </dl>
                    {person.soldUnitsByType.length > 0 && (
                      <dl
                        aria-label="Units sold by type"
                        className="flex flex-wrap gap-x-5 gap-y-1 text-xs"
                      >
                        {person.soldUnitsByType.map((item) => (
                          <div key={item.type} className="flex items-baseline gap-1.5">
                            <dt className="text-muted-foreground">{item.type}</dt>
                            <dd className="font-medium tabular-nums">
                              {item.count.toLocaleString()}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <EmptyState
          icon={Users}
          title="No one to compare"
          description="No sales activity in this period."
        />
      )}
    </section>
  );
}

/** One figure: a label on phones, a right-aligned column on wide screens; zero is muted. */
function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex gap-1 lg:block lg:text-right">
      <dt className="lg:sr-only">{label}</dt>
      <dd className={cn("lg:font-medium", value ? "text-foreground" : "text-muted-foreground/70")}>
        {whole(value)}
      </dd>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium tabular-nums">{value}</dd>
    </div>
  );
}
