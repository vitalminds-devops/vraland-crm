import Link from "next/link";
import type { ReactNode } from "react";
import { FileCheck2, Paperclip } from "lucide-react";
import {
  ChecklistProgress,
  ChecklistRow,
  ChecklistSection,
  missingFirst,
} from "@/components/common/checklist";
import { Panel } from "@/components/ui/panel";
import { requirementItems } from "../lib/bill-tabs";
import { SignedCtsUpload } from "./signed-cts-upload";

const improvementPrefix = "House improvement · ";
/** Units shown before "Show more"; the rest open on demand. */
const shownGroups = 2;

/**
 * The contact's required documents, with a progress bar: the buyer's requirements (missing
 * first), then a contract to sell per bill line, grouped under its unit. The bill and the
 * contact's Documents tab both show it; a contact's lines may span several opportunities.
 */
export function RequirementsPreview({
  dealId,
  requirements,
  ctsLines,
  canUpload,
  canUploadDocuments,
  canView,
  slips = [],
  receipts = [],
  actions,
}: {
  dealId: string;
  requirements: readonly {
    id: string;
    documentType: string;
    label: string;
    documentId: string | null;
  }[];
  /** Each line's opportunity, when they span several (a contact's); else `dealId`. */
  ctsLines: readonly { id: string; label: string; documentId: string | null; dealId?: string }[];
  canUpload: boolean;
  /** Whether the viewer can upload the contact's other required documents. */
  canUploadDocuments: boolean;
  /** Whether the viewer can open documents. */
  canView: boolean;
  /** The transaction slips attached to payments, each with what it paid. */
  slips?: readonly { paymentId: string; label: string }[];
  /** The contact's ARs, each opened to preview, download or (while waiting) void it. */
  receipts?: readonly { id: string; href: string; label: string }[];
  /** Header actions, such as Manage documents. */
  actions?: ReactNode;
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

  const ctsGroup = ([unit, lines]: (typeof groupList)[number]) => (
    <div key={unit}>
      <p className="px-4 pt-2 text-[13px] font-semibold">{unit}</p>
      <ul>
        {lines.map((line) => (
          <ChecklistRow
            key={line.id}
            label={
              line.label.startsWith(improvementPrefix)
                ? "House improvement"
                : /^(Parking|Slot)\b/.test(line.label)
                  ? "Parking"
                  : "Unit"
            }
            done={Boolean(line.documentId)}
            action={
              <SignedCtsUpload
                dealId={line.dealId ?? dealId}
                billItemId={line.id}
                documentId={canView ? line.documentId : null}
                canUpload={canUpload}
              />
            }
          />
        ))}
      </ul>
    </div>
  );

  return (
    <Panel
      title="Documents"
      meta={<span className="tabular-nums">{`${submitted} / ${items.length}`}</span>}
      actions={actions}
      flush
    >
      <ChecklistProgress done={submitted} total={items.length} label="Documents submitted" />
      {buyer.length > 0 && (
        <ChecklistSection
          title="Buyer requirements"
          done={buyer.filter((item) => item.documentId).length}
          total={buyer.length}
        >
          <ul>
            {missingFirst(buyer).map((item) => (
              <ChecklistRow
                key={item.id}
                label={item.label}
                done={Boolean(item.documentId)}
                action={
                  <SignedCtsUpload
                    dealId={dealId}
                    billItemId={item.id}
                    requirementId={item.id}
                    documentId={canView ? item.documentId : null}
                    canUpload={canUploadDocuments}
                  />
                }
              />
            ))}
          </ul>
        </ChecklistSection>
      )}
      {ctsLines.length > 0 && (
        <ChecklistSection
          title="Contracts to sell"
          done={ctsLines.filter((line) => line.documentId).length}
          total={ctsLines.length}
        >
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
        </ChecklistSection>
      )}
      {receipts.length > 0 && (
        <ChecklistSection title="Acknowledgement receipts">
          <ul>
            {receipts.map((receipt) => (
              <ChecklistRow
                key={receipt.id}
                label={receipt.label}
                done
                icon={
                  <FileCheck2
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                }
                action={
                  <Link
                    href={receipt.href}
                    className="text-[12.5px] font-medium text-primary hover:underline"
                  >
                    View
                  </Link>
                }
              />
            ))}
          </ul>
        </ChecklistSection>
      )}
      {slips.length > 0 && (
        <ChecklistSection title="Transaction slips">
          <ul>
            {slips.map((slip) => (
              <ChecklistRow
                key={slip.paymentId}
                label={slip.label}
                done
                icon={
                  <Paperclip aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                }
                action={
                  <a
                    href={`/api/payments/${slip.paymentId}/slip`}
                    className="text-[12.5px] font-medium text-primary hover:underline"
                  >
                    View
                  </a>
                }
              />
            ))}
          </ul>
        </ChecklistSection>
      )}
    </Panel>
  );
}
