import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { DocumentList, DocumentsFooter } from "../page";
import { listDocuments } from "@/features/documents/queries/document.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";
export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePagePermission("documents.view");
  await requirePagePermission("documents.archive");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const data = await listDocuments({ page, archived: true, shared: true });
  return (
    <PageContainer>
      <PageHeader
        title="Archived documents"
        actions={<BackButton fallbackHref="/documents" label="Back to documents" />}
      />
      <div className="mt-6 flex flex-col gap-6">
        <DocumentList
          rows={data.rows}
          action={data.canArchive ? "restore" : undefined}
          empty="No archived documents."
        />
        <DocumentsFooter
          shown={data.rows.length}
          total={data.total}
          previous={page > 1 ? `/documents/archive?page=${page - 1}` : undefined}
          next={page < data.pages ? `/documents/archive?page=${page + 1}` : undefined}
        />
      </div>
    </PageContainer>
  );
}
