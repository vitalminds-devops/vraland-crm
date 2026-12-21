import { notFound } from "next/navigation";
import { z } from "zod";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { RequirementChecklist, cardClass, formatContactName } from "@/features/contacts";
import { getContact } from "@/features/contacts/queries/contact.queries";
import {
  listArchivedContactRequirements,
  listContactRequirements,
} from "@/features/contacts/queries/requirement.queries";
import { SignedCtsUpload } from "@/features/billing/components/signed-cts-upload";
import { getContactCtsLines } from "@/features/billing/queries/signed-cts.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";

export default async function ContactDocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ bill?: string }>;
}) {
  const [{ id }, { bill }] = await Promise.all([params, searchParams]);
  // Opened from a bill: Back returns to that bill.
  const billId = bill && z.uuid().safeParse(bill).success ? bill : null;
  const context = await requirePagePermission("requirements.view");
  const data = await getContact(id);
  if (!data) notFound();
  const [requirements, archived, ctsLines] = await Promise.all([
    listContactRequirements(id),
    listArchivedContactRequirements(id),
    getContactCtsLines(id),
  ]);
  const canView = context.permissions.has("documents.view");
  return (
    <PageContainer>
      <PageHeader
        title="Documents"
        description={formatContactName(data.record)}
        actions={
          billId ? (
            <BackButton fallbackHref={`/billing/${billId}`} label="Back to bill" />
          ) : (
            <BackButton fallbackHref={`/contacts/${id}`} label="Back to contact" />
          )
        }
      />
      <section className={`mt-6 ${cardClass}`}>
        <RequirementChecklist
          contactId={id}
          requirements={requirements}
          archived={archived}
          canManage={context.permissions.has("requirements.manage")}
          lineRows={ctsLines.map((line) => ({
            id: line.id,
            label: `Contract to sell · ${line.label}`,
            documentId: line.documentId,
            action: (
              <SignedCtsUpload
                dealId={line.dealId}
                billItemId={line.id}
                documentId={canView ? line.documentId : null}
                canUpload={canManageBilling(context)}
              />
            ),
          }))}
        />
      </section>
    </PageContainer>
  );
}
