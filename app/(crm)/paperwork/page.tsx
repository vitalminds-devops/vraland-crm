import { notFound, redirect } from "next/navigation";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { formCardClass } from "@/components/ui/form-kit";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { listContacts } from "@/features/contacts/queries/contact.queries";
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
import { reservationFeeFor } from "@/features/receipts/actions/receipt.actions";
import { ReceiptBuyerPicker } from "@/features/receipts/components/receipt-buyer-picker";
import { LoiList } from "@/features/receipts/components/loi-list";
import { ReceiptForm } from "@/features/receipts/components/receipt-form";
import { LOI_FIELDS } from "@/features/receipts/lib/loi";
import { RECEIPT_FIELDS } from "@/features/receipts/lib/receipt";
import {
  getPaperworkTemplate,
  getReceiptFormOptions,
  listReceipts,
} from "@/features/receipts/queries/receipt.queries";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";

/**
 * Paperwork: the documents the CRM fills in, a tab each. AR makes acknowledgement receipts and
 * LOI makes each buyer's letter of intent from their AR (both for billing managers); CTS makes
 * contracts for opportunities that are ready. Each tab also holds its Word template.
 */
export default async function PaperworkPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; contact?: string; search?: string }>;
}) {
  const context = await getAuthorizationContext();
  if (!context) redirect("/login");
  const canAr = hasPermission(context, "billing.manage");
  const canCts = hasPermission(context, "deals.view");
  if (!canAr && !canCts) redirect("/forbidden");
  const q = await searchParams;
  const canLoi = canAr && hasPermission(context, "billing.view");
  // The tab asked for when allowed, else the first one this user has.
  const allowed = { ar: canAr, loi: canLoi, cts: canCts };
  const tab =
    q.tab && Object.hasOwn(allowed, q.tab) && allowed[q.tab as keyof typeof allowed]
      ? (q.tab as keyof typeof allowed)
      : canAr
        ? "ar"
        : "cts";
  const search = q.search?.trim() || undefined;

  const tabs = (
    <LinkTabs
      label="Paperwork"
      tabs={[
        ...(canAr ? [{ href: "/paperwork?tab=ar", label: "AR", active: tab === "ar" }] : []),
        ...(canLoi ? [{ href: "/paperwork?tab=loi", label: "LOI", active: tab === "loi" }] : []),
        ...(canCts ? [{ href: "/paperwork?tab=cts", label: "CTS", active: tab === "cts" }] : []),
      ]}
    />
  );

  return (
    <PageContainer className="max-w-5xl">
      <PageHeader
        title="Paperwork"
        description="Acknowledgement receipts, letters of intent and contracts to sell."
      />
      <div className="mt-6 space-y-4">
        {tabs}
        {tab === "ar" ? (
          <ArTab
            q={q}
            search={search}
            canCreate={hasPermission(context, "contacts.create")}
            canViewReceipts={hasPermission(context, "billing.view")}
          />
        ) : tab === "loi" ? (
          <LoiTab />
        ) : (
          <CtsTab
            search={search}
            canEditTemplates={hasPermission(context, "developments.update")}
          />
        )}
      </div>
    </PageContainer>
  );
}

async function ArTab({
  q,
  search,
  canCreate,
  canViewReceipts,
}: {
  q: { contact?: string };
  search: string | undefined;
  canCreate: boolean;
  canViewReceipts: boolean;
}) {
  if (q.contact) {
    const options = await getReceiptFormOptions(q.contact).catch(() => null);
    if (!options) notFound();
    // The preferred units' reservation fee starts the amount; picking others refreshes it.
    const amount = await reservationFeeFor({
      unitIds: options.initial.unitIds,
      parkingSlotIds: [],
    });
    return (
      <div className={formCardClass}>
        <ReceiptForm
          contact={{ id: options.contact.id, name: formatContactName(options.contact) }}
          developments={options.developments}
          initial={{ ...options.initial, amount }}
          branches={options.branches}
        />
      </div>
    );
  }
  // Contacts with an opportunity at Leads or Opportunity, newest first; the search narrows them.
  const [found, template] = await Promise.all([
    listContacts({ page: 1, search, pageSize: 25, stages: ["leads", "opportunity"] }),
    getPaperworkTemplate("ar"),
  ]);
  // Each listed buyer's latest AR, to view or download from their row.
  const receipts = canViewReceipts
    ? await listReceipts({ contactIds: found.rows.map((row) => row.id) })
    : [];
  const latestReceipt: Record<string, string> = {};
  for (const receipt of receipts) latestReceipt[receipt.contactId] ??= receipt.id;
  return (
    <ReceiptBuyerPicker
      latestReceipt={latestReceipt}
      found={found}
      search={search}
      canCreate={canCreate}
      templates={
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
          fieldGroups={[{ title: "AR fields", fields: RECEIPT_FIELDS }]}
        />
      }
    />
  );
}

async function LoiTab() {
  const [receipts, template] = await Promise.all([
    listReceipts({ recent: true }),
    getPaperworkTemplate("loi"),
  ]);
  return (
    <LoiList
      receipts={receipts}
      hasTemplate={Boolean(template)}
      templates={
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
      }
    />
  );
}

async function CtsTab({
  search,
  canEditTemplates,
}: {
  search: string | undefined;
  canEditTemplates: boolean;
}) {
  const [rows, templates] = await Promise.all([
    listCtsReady({ search }),
    canEditTemplates ? listCtsTemplates() : [],
  ]);
  return (
    <CtsReadyList
      rows={rows}
      search={search}
      templates={
        canEditTemplates && (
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
        )
      }
    />
  );
}
