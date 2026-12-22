import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";

/** One fact: a fixed label column, so values line up; label over value on a phone. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:gap-3">
      <dt className="shrink-0 text-muted-foreground sm:w-32">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">
        {children || <span className="text-muted-foreground/60">—</span>}
      </dd>
    </div>
  );
}

export function ContactOverviewCard({
  assignedTo,
  stage,
  offerType,
  marketingConsent,
}: {
  assignedTo: string | null;
  stage: string;
  offerType: string;
  marketingConsent: boolean;
}) {
  return (
    <Panel title="Overview" flush>
      <dl className="divide-y divide-border/40 text-[13px]">
        <Detail label="Assigned to">{assignedTo}</Detail>
        <Detail label="Pipeline stage">{stage}</Detail>
        <Detail label="Offer type">{offerType}</Detail>
        <Detail label="Marketing consent">{marketingConsent ? "Agreed" : "Not agreed"}</Detail>
      </dl>
    </Panel>
  );
}
