import { Edit3, FileText } from "lucide-react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { LinkTabs } from "@/components/common/link-tabs";
import { Panel } from "@/components/ui/panel";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink } from "@/components/ui/button";
import { InfoCard, formatContactName } from "@/features/contacts";
import { RequirementsPreview } from "@/features/billing/components/requirements-preview";
import { getContactCtsLines } from "@/features/billing/queries/signed-cts.queries";
import { canManageBilling } from "@/lib/permissions/policy";
import { ContactNotesPanel } from "@/features/contacts/components/contact-notes-panel";
import { ContactOpportunitiesPanel } from "@/features/contacts/components/contact-opportunities-panel";
import { ContactOverviewCard } from "@/features/contacts/components/contact-overview-card";
import {
  buildContactDetailGroups,
  buildEmploymentGroups,
  buildPurchasePreferenceGroups,
} from "@/features/contacts/lib/contact-detail-fields";
import { contactTabHref, contactTabs, parseContactTab } from "@/features/contacts/lib/contact-tabs";
import { label } from "@/features/properties/lib/helpers";
import { getContact } from "@/features/contacts/queries/contact.queries";
import { listContactOpportunities } from "@/features/contacts/queries/contact-opportunities.queries";
import { listContactRequirements } from "@/features/contacts/queries/requirement.queries";
import { listReceipts } from "@/features/receipts/queries/receipt.queries";
import { listPaymentReceipts } from "@/features/receipts/queries/payment-receipt.queries";
import { receiptNumber } from "@/features/receipts/lib/receipt";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function ContactDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const tab = parseContactTab(query.tab);
  const [data, context] = await Promise.all([
    getContact(id),
    requirePagePermission("contacts.view"),
  ]);
  if (!data) notFound();
  const canViewRequirements = context.permissions.has("requirements.view");
  const canViewReceipts = context.permissions.has("billing.view");
  const [requirements, waitingReceipts, paymentReceipts, opportunities, ctsLines] =
    await Promise.all([
      canViewRequirements ? listContactRequirements(id) : [],
      canViewReceipts ? listReceipts({ contactId: id }) : [],
      canViewReceipts ? listPaymentReceipts({ contactId: id }) : [],
      // Only the Overview tab lists them.
      tab === "overview" ? listContactOpportunities(id) : [],
      // Contracts to sell per bill line, only where the Documents tab shows them.
      tab === "documents" ? getContactCtsLines(id) : [],
    ]);
  // Each payment's AR, then any AR typed in before that still waits (voided from its page).
  const receipts = [
    ...paymentReceipts.map((payment) => ({
      id: payment.id,
      href: `/paperwork/receipts/${payment.id}?from=payment`,
      label: `AR · ${receiptNumber(payment.number)}`,
    })),
    ...waitingReceipts.map((receipt) => ({
      id: receipt.id,
      href: `/paperwork/receipts/${receipt.id}`,
      label: "AR · waiting",
    })),
  ];
  const c = data.record;
  // updateContact and addContactNote both need contacts.update.
  const canUpdate = context.permissions.has("contacts.update");
  const editHref = canUpdate ? `/contacts/${id}/edit` : undefined;
  const stage = data.deal?.stageName ?? "No opportunity";
  return (
    <PageContainer>
      {/* The shared header leaves a wide gap under its actions; the tabs sit closer. */}
      <div className="[&>div]:pb-3">
        <PageHeader
          title={formatContactName(c)}
          description={[c.contactCode, stage].filter(Boolean).join(" · ")}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {editHref && (
                <ButtonLink href={editHref} variant="primary" className="gap-2">
                  <Edit3 aria-hidden="true" className="size-4" />
                  Edit
                </ButtonLink>
              )}
              <BackButton fallbackHref="/contacts" label="Back to contacts" />
            </div>
          }
        />
      </div>
      <div className="space-y-3">
        <LinkTabs
          label="Contact"
          tabs={contactTabs.map((item) => ({
            href: contactTabHref(id, item.id),
            label: item.label,
            active: item.id === tab,
            count: item.id === "notes" ? data.notes.length : undefined,
          }))}
        />
        <div className="min-w-0 space-y-3">
          {/* Like the bill: the record on the left, its facts in a slim column on the right. */}
          {tab === "overview" && (
            <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0 space-y-3">
                <ContactOpportunitiesPanel opportunities={opportunities} />
                <InfoCard
                  title="Contact details"
                  groups={buildContactDetailGroups(c)}
                  editHref={editHref}
                  emptyMessage="No details yet."
                />
              </div>
              <ContactOverviewCard
                assignedTo={
                  [c.assignedFirstName, c.assignedLastName].filter(Boolean).join(" ") || null
                }
                stage={stage}
                offerType={data.deal ? label(data.deal.dealType) : "No opportunity"}
                marketingConsent={c.marketingConsent}
              />
            </div>
          )}
          {tab === "interest" && (
            <InfoCard
              title="Property interest"
              groups={[...buildPurchasePreferenceGroups(c), ...buildEmploymentGroups(c)]}
              editHref={editHref}
              emptyMessage="No preferences yet."
            />
          )}
          {tab === "documents" &&
            (canViewRequirements || receipts.length > 0 ? (
              // The bill's own Documents panel: one design for both pages.
              <RequirementsPreview
                dealId=""
                requirements={canViewRequirements ? requirements : []}
                ctsLines={ctsLines}
                receipts={receipts}
                canUpload={canManageBilling(context)}
                canUploadDocuments={context.permissions.has("requirements.manage")}
                canView={context.permissions.has("documents.view")}
                actions={
                  canViewRequirements && (
                    <ButtonLink
                      href={`/contacts/${id}/documents`}
                      variant="secondary"
                      size="sm"
                      className="gap-1.5"
                    >
                      <FileText aria-hidden="true" className="size-4" />
                      Manage documents
                    </ButtonLink>
                  )
                }
              />
            ) : (
              <Panel title="Documents">
                <p className="text-center text-[13px] text-muted-foreground">No documents.</p>
              </Panel>
            ))}
          {tab === "notes" && (
            <ContactNotesPanel
              contactId={id}
              canUpdate={canUpdate}
              intro={c.notes}
              notes={data.notes}
            />
          )}
        </div>
      </div>
    </PageContainer>
  );
}
