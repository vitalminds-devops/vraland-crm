import { redirect } from "next/navigation";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { CtsReadyList } from "@/features/deals/components/cts-ready-list";
import { CTS_FIELDS } from "@/features/deals/lib/cts";
import { listCtsReady } from "@/features/deals/queries/cts-ready.queries";
import {
  removeCtsTemplate,
  saveCtsTemplate,
} from "@/features/developments/actions/development-cts.actions";
import { listCtsTemplates } from "@/features/developments/queries/development.queries";
import { TemplatesButton } from "@/components/common/templates-button";
import {
  removeArTemplate,
  removeLoiTemplate,
  saveArTemplate,
  saveLoiTemplate,
} from "@/features/receipts/actions/receipt-template.actions";
import { ReceiptList } from "@/features/receipts/components/receipt-list";
import { ButtonLink } from "@/components/ui/button";
import { LOI_FIELDS } from "@/features/receipts/lib/loi";
import { RECEIPT_FIELDS, RECEIPT_TABLE_FIELDS } from "@/features/receipts/lib/receipt";
import { getPaperworkTemplate } from "@/features/receipts/queries/receipt.queries";
import { listPaymentReceipts } from "@/features/receipts/queries/payment-receipt.queries";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";

/**
 * Paperwork: the documents the CRM fills in, a tab each. Every payment recorded in Billing has
 * its acknowledgement receipt, and every reservation payment its letter of intent, filled from the
 * records; CTS makes contracts for opportunities that are ready. Templates sit in the header.
 */
export default async function PaperworkPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; search?: string }>;
}) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  // ARs and LOIs come from the payments recorded in Billing: seeing them needs View billing.
  const canAr = hasPermission(context, "billing.view");
  // Contracts print the bill and the buyer's TIN: billing data as well as the opportunity.
  const canCts = hasPermission(context, "deals.view") && hasPermission(context, "billing.view");
  if (!canAr && !canCts) redirect("/forbidden");
  const q = await searchParams;
  const canEditTemplates = hasPermission(context, "billing.manage");
  // The tab asked for when allowed, else the first one this user has.
  const allowed = { ar: canAr, loi: canAr, cts: canCts };
  const tab =
    q.tab && Object.hasOwn(allowed, q.tab) && allowed[q.tab as keyof typeof allowed]
      ? (q.tab as keyof typeof allowed)
      : canAr
        ? "ar"
        : "cts";
  const search = q.search?.trim() || undefined;
  const canEditCts = hasPermission(context, "developments.update");
  // Every tab's count, and the open tab's rows.
  const [rows, allPayments, reservations, ctsRows, templates] = await Promise.all([
    tab !== "cts" && canAr ? listPaymentReceipts({ search, reservations: tab === "loi" }) : null,
    canAr ? listPaymentReceipts({}) : null,
    canAr ? listPaymentReceipts({ reservations: true }) : null,
    canCts ? listCtsReady({ search: tab === "cts" ? search : undefined }) : null,
    tab === "ar"
      ? canEditTemplates && arTemplates()
      : tab === "loi"
        ? canEditTemplates && loiTemplates()
        : canEditCts && ctsTemplates(),
  ]);

  const tabs = (
    <LinkTabs
      label="Paperwork"
      tabs={[
        ...(canAr
          ? [
              {
                href: "/paperwork?tab=ar",
                label: "Acknowledgement receipts",
                active: tab === "ar",
                count: allPayments?.[0]?.total ?? 0,
              },
              {
                href: "/paperwork?tab=loi",
                label: "Letters of intent",
                active: tab === "loi",
                count: reservations?.[0]?.total ?? 0,
              },
            ]
          : []),
        ...(canCts
          ? [
              {
                href: "/paperwork?tab=cts",
                label: "Contracts to sell",
                active: tab === "cts",
                count: tab === "cts" && search ? undefined : (ctsRows?.length ?? 0),
              },
            ]
          : []),
      ]}
    />
  );

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title="Paperwork"
        actions={
          <>
            {templates}
            {/* An AR is made from a payment: New AR opens Billing to record one. */}
            {canEditTemplates && (
              <ButtonLink href="/billing" title="Record the payment in Billing to make its AR">
                New AR
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="space-y-4">
        {tabs}
        {tab === "cts" ? (
          <CtsReadyList rows={ctsRows ?? []} search={search} />
        ) : (
          // Each payment recorded in Billing has its AR, and each reservation its LOI.
          <ReceiptList rows={rows ?? []} search={search} doc={tab} />
        )}
      </div>
    </PageContainer>
  );
}

async function arTemplates() {
  const template = await getPaperworkTemplate("ar");
  return (
    <TemplatesButton
      rows={[
        {
          key: "ar",
          title: "AR template",
          fileName: template?.name ?? null,
          downloadHref: "/api/receipts/template",
          upload: saveArTemplate,
          remove: removeArTemplate,
        },
      ]}
      fieldGroups={[{ title: "AR fields", fields: [...RECEIPT_FIELDS, ...RECEIPT_TABLE_FIELDS] }]}
    />
  );
}

async function loiTemplates() {
  const template = await getPaperworkTemplate("loi");
  return (
    <TemplatesButton
      rows={[
        {
          key: "loi",
          title: "LOI template",
          fileName: template?.name ?? null,
          downloadHref: "/api/receipts/template?kind=loi",
          upload: saveLoiTemplate,
          remove: removeLoiTemplate,
        },
      ]}
      fieldGroups={[{ title: "LOI fields", fields: LOI_FIELDS }]}
    />
  );
}

async function ctsTemplates() {
  const templates = await listCtsTemplates();
  return (
    <TemplatesButton
      // Each development has two contracts: the units' CTS and the Fit-Out Agreement made
      // for House improvement lines.
      rows={templates.flatMap((template) => [
        {
          key: `${template.developmentId}-cts`,
          title: `CTS · ${template.developmentName}`,
          fileName: template.storageKey ? (template.name ?? "CTS template.docx") : null,
          downloadHref: `/api/developments/${template.developmentId}/cts`,
          upload: saveCtsTemplate,
          remove: removeCtsTemplate.bind(null, template.developmentId, "cts"),
          formFields: { developmentId: template.developmentId, kind: "cts" },
        },
        {
          key: `${template.developmentId}-fit-out`,
          title: `Fit-out · ${template.developmentName}`,
          fileName: template.fitOutStorageKey
            ? (template.fitOutName ?? "Fit-out template.docx")
            : null,
          downloadHref: `/api/developments/${template.developmentId}/cts?kind=fitOut`,
          upload: saveCtsTemplate,
          remove: removeCtsTemplate.bind(null, template.developmentId, "fitOut"),
          formFields: { developmentId: template.developmentId, kind: "fitOut" },
        },
      ])}
      fieldGroups={[
        {
          title: "CTS fields",
          fields: CTS_FIELDS,
          notes: [
            "Amounts in words: add _words, as in {price_words}.",
            "Leave out an empty one with its comma: {#buyer_spouse}, {buyer_spouse}{/buyer_spouse}.",
          ],
        },
      ]}
    />
  );
}
