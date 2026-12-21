import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { signedCtsType } from "../lib/document-types";
import { SignedCtsUpload } from "./signed-cts-upload";

/**
 * The contact's required documents on the bill, a check for each one with a file attached. The
 * contract to sell is one per bill line (a unit, a House improvement, a parking slot), uploaded here.
 */
export function RequirementsPreview({
  contactId,
  dealId,
  requirements,
  ctsLines,
  canUpload,
  canView,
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
  /** Whether the viewer can open documents. */
  canView: boolean;
}) {
  const items = [
    ...requirements
      .filter((item) => item.documentType !== signedCtsType)
      .map((item) => ({ ...item, line: false })),
    ...ctsLines.map((line) => ({
      id: line.id,
      label: `Contract to sell · ${line.label}`,
      documentId: line.documentId,
      line: true,
    })),
  ];
  const submitted = items.filter((item) => item.documentId).length;
  return (
    <Panel
      title="Documents"
      meta={`${submitted} of ${items.length} submitted`}
      actions={
        contactId && (
          <Link
            href={`/contacts/${contactId}/documents`}
            className="text-xs font-medium text-primary hover:underline"
          >
            Open
          </Link>
        )
      }
      flush
    >
      <ul className="divide-y divide-border/40 text-[13px]">
        {items.map((item) => (
          <li key={item.id} className="flex min-h-12 items-center gap-2.5 px-4 py-2">
            {item.documentId ? (
              <Check
                aria-hidden="true"
                className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              />
            ) : (
              <Circle aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/50" />
            )}
            <span
              title={item.label}
              className={cn("min-w-0 flex-1 truncate", !item.documentId && "text-muted-foreground")}
            >
              {item.label}
            </span>
            <span className="sr-only">{item.documentId ? "Submitted" : "Not submitted"}</span>
            {item.line && (
              <SignedCtsUpload
                dealId={dealId}
                billItemId={item.id}
                documentId={canView ? item.documentId : null}
                canUpload={canUpload}
              />
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
