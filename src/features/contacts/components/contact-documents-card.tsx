import Link from "next/link";
import { CheckCircle2, Circle, FileText } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { ButtonLink } from "@/components/ui/button";

const done = <CheckCircle2 aria-label="Submitted" className="size-4 shrink-0 text-emerald-600" />;

/** The required documents as a checklist, then each AR. */
export function ContactDocumentsCard({
  contactId,
  requirements,
  receipts,
  canViewRequirements,
}: {
  contactId: string;
  requirements: readonly { id: string; label: string; documentId: string | null }[];
  receipts: readonly { id: string; href: string; label: string }[];
  canViewRequirements: boolean;
}) {
  return (
    <Panel
      id="requirements"
      title="Documents"
      // The required documents only; ARs are listed without counting.
      meta={
        canViewRequirements &&
        `${requirements.filter((r) => r.documentId).length}/${requirements.length}`
      }
      actions={
        canViewRequirements && (
          <ButtonLink
            href={`/contacts/${contactId}/documents`}
            variant="secondary"
            size="sm"
            className="gap-1.5"
          >
            <FileText aria-hidden="true" className="size-4" />
            Manage documents
          </ButtonLink>
        )
      }
    >
      {requirements.length || receipts.length ? (
        <ul className="grid gap-y-2.5 text-[13px]">
          {requirements.map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              {r.documentId ? (
                done
              ) : (
                <Circle
                  aria-label="Not submitted"
                  className="size-4 shrink-0 text-muted-foreground/50"
                />
              )}
              <span className={r.documentId ? "" : "text-muted-foreground"}>{r.label}</span>
            </li>
          ))}
          {/* Each AR, opened to preview, download or (while waiting) void it. */}
          {receipts.map((receipt) => (
            <li key={receipt.id} className="flex items-center gap-2">
              {done}
              <Link href={receipt.href} className="hover:text-primary hover:underline">
                {receipt.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">No documents yet.</p>
      )}
    </Panel>
  );
}
