import Link from "next/link";
import { FileCheck2, FileText } from "lucide-react";
import {
  ChecklistProgress,
  ChecklistRow,
  ChecklistSection,
  missingFirst,
} from "@/components/common/checklist";
import { Panel } from "@/components/ui/panel";
import { ButtonLink } from "@/components/ui/button";
import { SignedCtsUpload } from "@/features/billing/components/signed-cts-upload";

/**
 * The contact's documents as the bill shows them: a progress bar, the required documents (missing
 * first) each with View and Upload, then each AR in its own section.
 */
export function ContactDocumentsCard({
  contactId,
  requirements,
  receipts,
  canViewRequirements,
  canUpload,
  canView,
}: {
  contactId: string;
  requirements: readonly { id: string; label: string; documentId: string | null }[];
  receipts: readonly { id: string; href: string; label: string }[];
  canViewRequirements: boolean;
  /** Whether the viewer can upload required documents. */
  canUpload: boolean;
  /** Whether the viewer can open documents. */
  canView: boolean;
}) {
  const submitted = requirements.filter((r) => r.documentId).length;
  return (
    <Panel
      id="requirements"
      title="Documents"
      meta={
        canViewRequirements && (
          <span className="tabular-nums">{`${submitted} / ${requirements.length}`}</span>
        )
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
      flush
    >
      {requirements.length || receipts.length ? (
        <>
          {canViewRequirements && requirements.length > 0 && (
            <>
              <ChecklistProgress
                done={submitted}
                total={requirements.length}
                label="Documents submitted"
              />
              <ChecklistSection
                title="Required documents"
                done={submitted}
                total={requirements.length}
              >
                <ul>
                  {missingFirst(requirements).map((r) => (
                    <ChecklistRow
                      key={r.id}
                      label={r.label}
                      done={Boolean(r.documentId)}
                      action={
                        <SignedCtsUpload
                          dealId=""
                          billItemId={r.id}
                          requirementId={r.id}
                          documentId={canView ? r.documentId : null}
                          canUpload={canUpload}
                        />
                      }
                    />
                  ))}
                </ul>
              </ChecklistSection>
            </>
          )}
          {/* Each AR, opened to preview, download or (while waiting) void it. */}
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
        </>
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">No documents yet.</p>
      )}
    </Panel>
  );
}
