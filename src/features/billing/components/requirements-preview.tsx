import { Check, Circle, Paperclip } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { requirementItems } from "../lib/bill-tabs";
import { SignedCtsUpload } from "./signed-cts-upload";

const improvementPrefix = "House improvement · ";
/** Units shown before "Show more"; the rest open on demand. */
const shownGroups = 2;

/**
 * The contact's required documents on the bill, with a progress bar: the buyer's requirements
 * (missing first), then a contract to sell per bill line, grouped under its unit.
 */
export function RequirementsPreview({
  contactId,
  dealId,
  requirements,
  ctsLines,
  canUpload,
  canUploadDocuments,
  canView,
  slips = [],
}: {
  contactId: string | null;
  dealId: string;
  requirements: readonly {
    id: string;
    documentType: string;
    label: string;
    documentId: string | null;
  }[];
  ctsLines: readonly { id: string; label: string; documentId: string | null }[];
  canUpload: boolean;
  /** Whether the viewer can upload the contact's other required documents. */
  canUploadDocuments: boolean;
  /** Whether the viewer can open documents. */
  canView: boolean;
  /** The transaction slips attached to payments, each with what it paid. */
  slips?: readonly { paymentId: string; label: string }[];
}) {
  const items = requirementItems(requirements, ctsLines);
  const buyer = items.filter((item) => !item.line);
  const submitted = items.filter((item) => item.documentId).length;
  // Each unit with its House improvement; the first part of the label names the group.
  const groups = new Map<string, typeof ctsLines>();
  for (const line of ctsLines) {
    const improvement = line.label.startsWith(improvementPrefix);
    const key = (improvement ? line.label.slice(improvementPrefix.length) : line.label).split(
      " · ",
    )[0];
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  const groupList = [...groups];

  const row = (key: string, label: string, documentId: string | null, action: ReactNode) => (
    <li key={key} className="flex min-h-11 items-center gap-2.5 px-4 py-1.5">
      {documentId ? (
        <Check
          aria-hidden="true"
          className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
        />
      ) : (
        <Circle aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/50" />
      )}
      <span
        title={label}
        className={cn("min-w-0 flex-1 truncate", documentId && "text-muted-foreground")}
      >
        {label}
      </span>
      <span className="sr-only">{documentId ? "Submitted" : "Not submitted"}</span>
      {action}
    </li>
  );
  const heading = (title: string, done: number, of: number) => (
    <p className="flex justify-between px-4 pt-3 pb-1 text-[12px] text-muted-foreground">
      <span>{title}</span>
      <span className="tabular-nums">{`${done} of ${of}`}</span>
    </p>
  );
  const ctsGroup = ([unit, lines]: (typeof groupList)[number]) => (
    <div key={unit}>
      <p className="px-4 pt-2 text-[13px] font-semibold">{unit}</p>
      <ul className="text-[13px]">
        {lines.map((line) =>
          row(
            line.id,
            line.label.startsWith(improvementPrefix)
              ? "House improvement"
              : /^(Parking|Slot)\b/.test(line.label)
                ? "Parking"
                : "Unit",
            line.documentId,
            <SignedCtsUpload
              dealId={dealId}
              billItemId={line.id}
              documentId={canView ? line.documentId : null}
              canUpload={canUpload}
            />,
          ),
        )}
      </ul>
    </div>
  );

  return (
    <Panel
      title="Documents"
      meta={
        <span className="flex items-center gap-3">
          <span className="tabular-nums">{`${submitted} / ${items.length}`}</span>
          {contactId && (
            <Link
              href={`/contacts/${contactId}/documents?bill=${dealId}`}
              className="text-xs font-medium text-primary hover:underline"
            >
              Open
            </Link>
          )}
        </span>
      }
      flush
    >
      <div
        role="progressbar"
        aria-label="Documents submitted"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={submitted}
        className="mx-4 mb-1 h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${items.length ? (submitted / items.length) * 100 : 0}%` }}
        />
      </div>
      {buyer.length > 0 && (
        <section className="border-t border-border/40 pb-2">
          {heading(
            "Buyer requirements",
            buyer.filter((item) => item.documentId).length,
            buyer.length,
          )}
          {/* Missing first: what still needs uploading. */}
          <ul className="text-[13px]">
            {[...buyer]
              .sort((a, b) => Number(Boolean(a.documentId)) - Number(Boolean(b.documentId)))
              .map((item) =>
                row(
                  item.id,
                  item.label,
                  item.documentId,
                  <SignedCtsUpload
                    dealId={dealId}
                    billItemId={item.id}
                    requirementId={item.id}
                    documentId={canView ? item.documentId : null}
                    canUpload={canUploadDocuments}
                  />,
                ),
              )}
          </ul>
        </section>
      )}
      {ctsLines.length > 0 && (
        <section className="border-t border-border/40 pb-2">
          {heading(
            "Contracts to sell",
            ctsLines.filter((line) => line.documentId).length,
            ctsLines.length,
          )}
          {groupList.slice(0, shownGroups).map(ctsGroup)}
          {groupList.length > shownGroups && (
            <details className="group">
              <summary className="cursor-pointer list-none px-4 py-2 text-[13px] text-muted-foreground hover:text-foreground group-open:hidden">
                Show{" "}
                {groupList
                  .slice(shownGroups)
                  .map(([unit]) => unit)
                  .join(", ")}{" "}
                ({groupList.slice(shownGroups).reduce((sum, [, lines]) => sum + lines.length, 0)}{" "}
                more)
              </summary>
              {groupList.slice(shownGroups).map(ctsGroup)}
            </details>
          )}
        </section>
      )}
      {slips.length > 0 && (
        <section className="border-t border-border/40 pb-2">
          {heading("Transaction slips", slips.length, slips.length)}
          <ul className="text-[13px]">
            {slips.map((slip) => (
              <li key={slip.paymentId} className="flex min-h-11 items-center gap-2.5 px-4 py-1.5">
                <Paperclip aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <span title={slip.label} className="min-w-0 flex-1 truncate">
                  {slip.label}
                </span>
                <a
                  href={`/api/payments/${slip.paymentId}/slip`}
                  className="text-[12.5px] font-medium text-primary hover:underline"
                >
                  View
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Panel>
  );
}
