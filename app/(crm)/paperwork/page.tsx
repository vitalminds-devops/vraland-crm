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
import { ReceiptList } from "@/features/receipts/components/receipt-list";
import { NewReceiptDialog } from "@/features/receipts/components/new-receipt-dialog";
import { ButtonLink } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { LOI_FIELDS } from "@/features/receipts/lib/loi";
import { RECEIPT_FIELDS } from "@/features/receipts/lib/receipt";
import {
  getPaperworkTemplate,
  getReceiptFormOptions,
  listReceiptRows,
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
  searchParams: Promise<{
    tab?: string;
    contact?: string;
    search?: string;
    new?: string;
    buyer?: string;
  }>;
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

  const canViewReceipts = hasPermission(context, "billing.view");
  const canEditCts = hasPermission(context, "developments.update");
  // Every tab's count, and the open tab's rows.
  const [receiptRows, allReceipts, ctsRows, templates] = await Promise.all([
    tab === "ar" && canViewReceipts && !q.contact ? listReceiptRows(search) : null,
    canViewReceipts && (canAr || canLoi) ? listReceiptRows() : null,
    canCts ? listCtsReady({ search: tab === "cts" ? search : undefined }) : null,
    tab === "ar"
      ? arTemplates()
      : tab === "loi"
        ? loiTemplates()
        : canEditCts
          ? ctsTemplates()
          : null,
  ]);
  const receiptCount = allReceipts?.[0]?.total ?? 0;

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
                count: canViewReceipts ? receiptCount : undefined,
              },
            ]
          : []),
        ...(canLoi
          ? [
              {
                href: "/paperwork?tab=loi",
                label: "Letters of intent",
                active: tab === "loi",
                count: receiptCount,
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
            {canAr && (
              <ButtonLink href="/paperwork?tab=ar&new=1" className="gap-1.5">
                <Plus aria-hidden="true" className="size-4" />
                New AR
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="mt-6 space-y-4">
        {tabs}
        {tab === "ar" ? (
          <ArTab
            q={q}
            rows={receiptRows}
            search={search}
            canCreate={hasPermission(context, "contacts.create")}
          />
        ) : tab === "loi" ? (
          <LoiTab />
        ) : (
          <CtsReadyList rows={ctsRows ?? []} search={search} />
        )}
      </div>
    </PageContainer>
  );
}

async function ArTab({
  q,
  rows,
  search,
  canCreate,
}: {
  q: { contact?: string; new?: string; buyer?: string };
  rows: Awaited<ReturnType<typeof listReceiptRows>> | null;
  search: string | undefined;
  canCreate: boolean;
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
  const buyer = q.buyer?.trim() || undefined;
  // New AR's Buyer step: contacts with an opportunity at Leads or Opportunity.
  const found = q.new
    ? await listContacts({
        page: 1,
        search: buyer,
        pageSize: 25,
        stages: ["leads", "opportunity"],
      })
    : null;
  return (
    <>
      {rows ? (
        <ReceiptList rows={rows} search={search} />
      ) : (
        <p className="text-center text-[13px] text-muted-foreground">
          Seeing ARs needs View billing.
        </p>
      )}
      {found && (
        <NewReceiptDialog>
          <ReceiptBuyerPicker found={found} search={buyer} canCreate={canCreate} />
        </NewReceiptDialog>
      )}
    </>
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
      fieldGroups={[{ title: "AR fields", fields: RECEIPT_FIELDS }]}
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

async function LoiTab() {
  const [receipts, template] = await Promise.all([
    listReceipts({ recent: true }),
    getPaperworkTemplate("loi"),
  ]);
  return <LoiList receipts={receipts} hasTemplate={Boolean(template)} />;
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
