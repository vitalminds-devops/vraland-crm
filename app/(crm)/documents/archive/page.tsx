import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ListToolbar } from "@/components/common/list-toolbar";
import { DocumentList, DocumentsFooter } from "../page";
import { listDocuments } from "@/features/documents/queries/document.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";
export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  await requirePagePermission("documents.view");
  await requirePagePermission("documents.archive");
  const q = await searchParams;
  const page = Math.max(1, Number(q.page) || 1);
  const search = q.search?.trim() || undefined;
  const data = await listDocuments({ page, archived: true, shared: true, search });
  // Paging keeps the search.
  const pageHref = (to: number) =>
    `/documents/archive?${new URLSearchParams({ page: String(to), ...(search ? { search } : {}) })}`;
  return (
    <PageContainer>
      <PageHeader
        title="Archived documents"
        actions={<BackButton fallbackHref="/documents" label="Back to documents" />}
      />
      <div className="mt-6 flex flex-col gap-6">
        <ListToolbar
          search={{
            value: search,
            label: "Search archived documents",
            placeholder: "Search archived documents",
          }}
        />
        <DocumentList
          rows={data.rows}
          action={data.canArchive ? "restore" : undefined}
          empty="No archived documents."
        />
        <DocumentsFooter
          shown={data.rows.length}
          total={data.total}
          previous={page > 1 ? pageHref(page - 1) : undefined}
          next={page < data.pages ? pageHref(page + 1) : undefined}
        />
      </div>
    </PageContainer>
  );
}
