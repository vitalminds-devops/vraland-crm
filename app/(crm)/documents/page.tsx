import {
  Download,
  File,
  FileImage,
  FileText,
  FileType,
  Search,
  type LucideIcon,
} from "lucide-react";
import { FilterForm } from "@/components/common/filter-form";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArchiveButton,
  DocumentUpload,
  RestoreButton,
} from "@/features/documents/components/document-forms";
import { listDocuments } from "@/features/documents/queries/document.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

/** A short, readable file kind instead of the raw MIME type. */
export const fileKind = (mimeType: string | null) =>
  mimeType === "application/pdf"
    ? "PDF"
    : mimeType?.startsWith("image/")
      ? "Image"
      : mimeType?.includes("word")
        ? "Word"
        : mimeType === "text/plain"
          ? "Text"
          : "File";

export const size = (v: number | null) =>
  v === null
    ? "—"
    : v < 1024
      ? `${v} B`
      : v < 1048576
        ? `${(v / 1024).toFixed(1)} KB`
        : `${(v / 1048576).toFixed(1)} MB`;

const input = "rounded-md border bg-background px-3 py-2 text-sm";

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
  }>;
}) {
  await requirePagePermission("documents.view");
  const q = await searchParams;
  const page = Math.max(1, Number(q.page) || 1);
  const data = await listDocuments({
    page,
    search: q.search,
    shared: true,
  });
  const pageHref = (target: number) =>
    `/documents?${new URLSearchParams({
      ...(q.search ? { search: q.search } : {}),
      page: String(target),
    }).toString()}`;

  return (
    <PageContainer>
      <PageHeader
        title="Documents"
        description="Shared files, forms and templates. Download, save as PDF or print."
        actions={
          <>
            {data.canArchive && (
              <ButtonLink href="/documents/archive" variant="secondary">
                Archive
              </ButtonLink>
            )}
            {data.canManage && <DocumentUpload shared />}
          </>
        }
      />
      <div className="mt-6 flex flex-col gap-6">
        <FilterForm className="flex flex-wrap items-center gap-2">
          <label className="relative w-full min-w-0 sm:max-w-md">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              name="search"
              defaultValue={q.search}
              placeholder="Search shared files"
              aria-label="Search documents"
              className={`${input} bg-card pl-9`}
            />
          </label>
          {q.search && (
            <ButtonLink href="/documents" variant="ghost" className="shrink-0">
              Clear
            </ButtonLink>
          )}
        </FilterForm>
        <DocumentList
          rows={data.rows}
          action={data.canArchive ? "archive" : undefined}
          empty={
            q.search
              ? "No shared files match your search."
              : "No shared files yet. An administrator can upload forms and templates here."
          }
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

/** Each kind of file's tile, in the brand colours. */
const kindTile: Record<string, { icon: LucideIcon; tone: ListCardTone }> = {
  PDF: { icon: FileText, tone: "purple" },
  Image: { icon: FileImage, tone: "blue" },
  Word: { icon: FileType, tone: "navy" },
  Text: { icon: FileText, tone: "gray" },
};
const otherTile = { icon: File, tone: "gray" as const };

/** Shared files as cards; the main list archives them, the archive restores them. */
export function DocumentList({
  rows,
  action,
  empty = "No documents yet.",
}: {
  rows: Awaited<ReturnType<typeof listDocuments>>["rows"];
  empty?: string;
  /** The per-file button: archive on the main list, restore on the archive. */
  action?: "archive" | "restore";
}) {
  if (!rows.length)
    return (
      <div className="grid min-h-48 place-items-center rounded-xl border border-border/60 bg-card px-6 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  return (
    <ul className="space-y-3">
      {rows.map((v) => {
        const kind = fileKind(v.mimeType);
        const tile = kindTile[kind] ?? otherTile;
        return (
          <ListCard
            key={v.id}
            href={`/documents/${v.id}`}
            label={`Open ${v.name}`}
            icon={tile.icon}
            tone={tile.tone}
            title={
              <span className="line-clamp-2 [overflow-wrap:anywhere]" title={v.name}>
                {v.name}
              </span>
            }
            meta={[
              `${kind} · ${size(v.fileSizeBytes)}`,
              `Uploaded by ${
                [v.creatorFirstName, v.creatorLastName].filter(Boolean).join(" ") || "Administrator"
              }`,
              v.createdAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                timeZone: "Asia/Manila",
              }),
            ]}
            actions={
              <>
                <a
                  href={`/api/documents/${v.id}/download`}
                  aria-label={`Download ${v.name}`}
                  title={`Download ${v.name}`}
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                    className: "gap-1.5 bg-primary/10 text-primary shadow-none hover:bg-primary/15",
                  })}
                >
                  <Download aria-hidden="true" className="size-3.5 shrink-0" />
                  Download
                </a>
                {action === "archive" && <ArchiveButton id={v.id} />}
                {action === "restore" && <RestoreButton id={v.id} />}
              </>
            }
          />
        );
      })}
    </ul>
  );
}

/** "Showing 12 of 30 documents" with Previous and Next. */
export function DocumentsFooter({
  shown,
  total,
  previous,
  next,
}: {
  shown: number;
  total: number;
  previous?: string;
  next?: string;
}) {
  if (!total) return null;
  return (
    <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
      <span className="text-muted-foreground">
        Showing {shown} of {total.toLocaleString()} {total === 1 ? "document" : "documents"}
      </span>
      <div className="flex gap-2">
        {previous && (
          <ButtonLink href={previous} variant="secondary" size="sm">
            Previous
          </ButtonLink>
        )}
        {next && (
          <ButtonLink href={next} variant="secondary" size="sm">
            Next
          </ButtonLink>
        )}
      </div>
    </footer>
  );
}
