import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { formatContactName } from "@/features/contacts";
import { dealTypeLabel } from "../lib/deal-label";
import { humanize, personName } from "../lib/deal-tabs";
import type { DealPageData } from "./deal-page-types";

/** One detail: a fixed label column, so values line up; label over value on a phone. */
function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-muted-foreground sm:w-28">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

function Role({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 text-[12px] text-muted-foreground">{children}</span>;
}

const dash = <span className="text-muted-foreground/60">—</span>;

/** Who the opportunity is for and who works it; the header names the rest. */
export function DealDetailsCard({ data }: { data: DealPageData }) {
  const d = data.deal;
  return (
    <Panel title="Details" flush>
      <dl className="divide-y divide-border/40 text-[13px]">
        <Detail label="Contacts">
          {data.contacts.length ? (
            <ul className="space-y-1.5">
              {data.contacts.map((v) => (
                <li key={`${v.id}-${v.role}`} className="flex items-baseline justify-between gap-2">
                  <Link
                    href={`/contacts/${v.id}`}
                    className="min-w-0 truncate font-medium text-primary hover:underline"
                  >
                    {formatContactName(v)}
                  </Link>
                  <Role>
                    {humanize(v.role)}
                    {v.isPrimary ? " · Primary" : ""}
                  </Role>
                </li>
              ))}
            </ul>
          ) : (
            dash
          )}
        </Detail>
        <Detail label="Assigned to">
          {data.agents.length ? (
            <ul className="space-y-1.5">
              {data.agents.map((v) => (
                <li key={v.id} className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate">{personName(v.firstName, v.lastName)}</span>
                  <Role>{humanize(v.role)}</Role>
                </li>
              ))}
            </ul>
          ) : (
            (personName(data.agentFirstName, data.agentLastName) ?? dash)
          )}
        </Detail>
        <Detail label="Team lead">
          {personName(data.brokerFirstName, data.brokerLastName) ?? dash}
        </Detail>
        <Detail label="Offer type">{dealTypeLabel(d.dealType)}</Detail>
        <Detail label="Probability">
          <span className="tabular-nums">{Number(d.probability)}%</span>
        </Detail>
      </dl>
    </Panel>
  );
}
