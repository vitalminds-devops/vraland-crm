import { Archive } from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { ListToolbar } from "@/components/common/list-toolbar";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ListCard } from "@/components/common/list-card";
import { ButtonLink } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import {
  RestoreContactButton,
  LifecycleBadge,
  formatContactName,
  formatDate,
  getInitials,
} from "@/features/contacts";
import {
  listArchivedContacts,
  listRestoreAgents,
} from "@/features/contacts/queries/contact.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

const PAGE_SIZES = [10, 25, 50, 100];

export default async function ArchivedContactsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    pageSize?: string;
  }>;
}) {
  await requirePagePermission("contacts.delete");
  const q = await searchParams;
  const page = Math.max(1, Math.floor(Number(q.page) || 1));
  const pageSize = PAGE_SIZES.includes(Number(q.pageSize)) ? Number(q.pageSize) : 25;
  const [data, agents] = await Promise.all([
    listArchivedContacts({ page, search: q.search, pageSize }),
    listRestoreAgents(),
  ]);

  const pageHref = (target: number) =>
    `/contacts/archive?${new URLSearchParams({
      ...(q.search ? { search: q.search } : {}),
      pageSize: String(pageSize),
      page: String(target),
    }).toString()}`;

  return (
    <PageContainer>
      <PageHeader
        title="Archived contacts"
        description="Restore to bring one back"
        actions={<BackButton fallbackHref="/contacts" label="Back to contacts" />}
      />
      <div className="mt-6 flex flex-col gap-6">
        <ListToolbar
          search={{
            value: q.search,
            label: "Search archived contacts",
            placeholder: "Search archived contacts",
          }}
          selects={[
            {
              name: "pageSize",
              label: "Contacts per page",
              value: String(pageSize),
              options: PAGE_SIZES.map((size) => ({
                value: String(size),
                label: `${size} per page`,
              })),
            },
          ]}
        />

        {data.rows.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-card py-16">
            <EmptyState icon={Archive} title={q.search ? "No matches" : "No archived contacts"} />
          </div>
        ) : (
          <>
            <ul className="space-y-3">
              {data.rows.map((row) => (
                <ListCard
                  key={row.id}
                  leading={
                    <InitialsAvatar
                      className="size-10"
                      initials={getInitials(row.firstName ?? "", row.lastName ?? "")}
                    />
                  }
                  title={formatContactName(row)}
                  badge={<LifecycleBadge value={row.lifecycleStage} />}
                  meta={[
                    row.contactCode,
                    row.email || "No email",
                    `Assigned to: ${
                      [row.assignedFirstName, row.assignedLastName].filter(Boolean).join(" ") ||
                      "Unassigned"
                    }`,
                    `Archived ${row.deletedAt ? formatDate(row.deletedAt) : "on an unknown date"}`,
                  ]}
                  actions={
                    row.expiredAt ? (
                      <span
                        className="text-xs text-muted-foreground"
                        title="Expired after 30 days in Leads"
                      >
                        Expired
                      </span>
                    ) : (
                      <RestoreContactButton contactId={row.id} agents={agents} />
                    )
                  }
                />
              ))}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <span className="text-muted-foreground">
                Showing {data.rows.length} of {data.total.toLocaleString()} archived{" "}
                {data.total === 1 ? "contact" : "contacts"}
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <ButtonLink href={pageHref(page - 1)} variant="secondary" size="sm">
                    Previous
                  </ButtonLink>
                )}
                {page < data.pages && (
                  <ButtonLink href={pageHref(page + 1)} variant="secondary" size="sm">
                    Next
                  </ButtonLink>
                )}
              </div>
            </footer>
          </>
        )}
      </div>
    </PageContainer>
  );
}
