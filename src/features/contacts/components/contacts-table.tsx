"use client";

import { useRouter } from "next/navigation";
import { User } from "lucide-react";
import { ContactRow } from "./contact-row";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TablePagination } from "@/components/ui/table-pagination";

type Contact = {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  email: string | null;
  mobilePhone1: string | null;
  mobilePhone2: string | null;
  mobilePhone3: string | null;
  preferredContactMethods: readonly string[];
  employmentType: string | null;
  lifecycleStage: string | null;
  pipelineStage: string | null;
  stageProbability: number | null;
  assignedFirstName: string | null;
  assignedLastName: string | null;
  brokerUserId?: string | null;
  brokerFirstName: string | null;
  brokerLastName: string | null;
  approvalStatus: string;
  createdAt: Date | string;
};

/** The list's orders, as the sort and dir the server reads. */
const sortOptions = [
  { value: "", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "contact:asc", label: "Name A–Z" },
  { value: "contact:desc", label: "Name Z–A" },
  { value: "stage:asc", label: "Stage" },
] as const;

type ContactsTableProps = {
  contacts: Contact[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
  sort?: string;
  dir?: string;
  isLoading?: boolean;
  hasActiveFilters?: boolean;
  canArchive: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canViewDocuments?: boolean;
  canReassign?: boolean;
  onReassignBroker?: (contactId: string) => void;
};

export function ContactsTable({
  contacts,
  total,
  page,
  pages,
  pageSize,
  sort,
  dir,
  isLoading = false,
  hasActiveFilters = false,
  canArchive = false,
  canCreate = false,
  canEdit = false,
  canViewDocuments = false,
  canReassign = false,
  onReassignBroker,
}: ContactsTableProps) {
  const router = useRouter();

  const push = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    router.push(`/contacts?${params.toString()}`, { scroll: false });
  };

  const changeSort = (value: string) =>
    push((params) => {
      params.set("page", "1");
      const [nextSort, nextDir] = value.split(":");
      if (nextSort) {
        params.set("sort", nextSort);
        params.set("dir", nextDir ?? "asc");
      } else {
        params.delete("sort");
        params.delete("dir");
      }
    });

  const gotoPage = (next: number) =>
    push((params) => {
      params.set("page", String(Math.min(Math.max(1, next), pages)));
    });

  const changePageSize = (size: number) =>
    push((params) => {
      params.set("pageSize", String(size));
      params.set("page", "1");
    });

  if (isLoading) {
    return (
      <ul aria-busy="true" className="space-y-3 p-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <li
            key={i}
            className="flex items-center gap-4 rounded-xl border border-border/60 bg-card px-5 py-4"
          >
            <div className="size-9 animate-pulse rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 animate-pulse rounded bg-muted" />
              <div className="h-3 w-64 animate-pulse rounded bg-muted" />
            </div>
            <div className="h-8 w-20 animate-pulse rounded-lg bg-muted" />
          </li>
        ))}
      </ul>
    );
  }

  if (contacts.length === 0) {
    return (
      <div className="py-16">
        <EmptyState
          icon={User}
          title={hasActiveFilters ? "No matches" : "No contacts yet"}
          action={
            hasActiveFilters ? (
              <ButtonLink href="/contacts" variant="secondary">
                Clear filters
              </ButtonLink>
            ) : canCreate ? (
              <ButtonLink href="/contacts/new" variant="primary">
                Add contact
              </ButtonLink>
            ) : undefined
          }
        />
      </div>
    );
  }

  const currentSort = sort ? `${sort}:${dir === "desc" ? "desc" : "asc"}` : "";

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-3 pt-3">
        <span className="text-[12.5px] text-muted-foreground tabular-nums">
          {total} {total === 1 ? "contact" : "contacts"}
        </span>
        <NativeSelect
          aria-label="Sort contacts"
          value={sortOptions.some((option) => option.value === currentSort) ? currentSort : ""}
          onChange={(event) => changeSort(event.target.value)}
          className="h-8 bg-card pr-8 text-[13px] shadow-none"
          wrapperClassName="w-40 shrink-0"
        >
          {sortOptions.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <ul className="space-y-3 p-3">
        {contacts.map((contact) => (
          <ContactRow
            key={contact.id}
            contact={contact}
            canEdit={canEdit}
            canViewDocuments={canViewDocuments}
            canArchive={canArchive}
            canReassign={canReassign}
            onReassignBroker={onReassignBroker}
          />
        ))}
      </ul>

      <TablePagination
        page={page}
        pages={pages}
        pageSize={pageSize}
        onPageChange={gotoPage}
        onPageSizeChange={changePageSize}
      />
    </>
  );
}
