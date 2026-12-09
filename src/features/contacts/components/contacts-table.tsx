"use client";

import { useRouter } from "next/navigation";
import { User } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { CONTACT_LIST_GRID } from "../lib/contact-list";
import { ContactRow } from "./contact-row";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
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

type ContactsTableProps = {
  contacts: Contact[];
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  isLoading?: boolean;
  hasActiveFilters?: boolean;
  canArchive: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canViewDocuments?: boolean;
  canMoveToOpportunity?: boolean;
  canReassign?: boolean;
  onReassignBroker?: (contactId: string) => void;
};

export function ContactsTable({
  contacts,
  page,
  pages,
  total,
  pageSize,
  isLoading = false,
  hasActiveFilters = false,
  canArchive = false,
  canCreate = false,
  canEdit = false,
  canViewDocuments = false,
  canMoveToOpportunity = false,
  canReassign = false,
  onReassignBroker,
}: ContactsTableProps) {
  const router = useRouter();

  const push = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    router.push(`/contacts?${params.toString()}`, { scroll: false });
  };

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
      <ul aria-busy="true" className="space-y-3">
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
      <div className="rounded-xl border border-border/60 bg-card py-16">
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

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
        <div
          aria-hidden="true"
          className={cn(
            "hidden border-b border-border/60 px-5 py-3 text-[13px] text-muted-foreground",
            CONTACT_LIST_GRID,
          )}
        >
          <span>Contact</span>
          <span>Stage</span>
          <span>Assigned to</span>
          <span>Added</span>
          <span />
        </div>
        <ul className="divide-y divide-border/60">
          {contacts.map((contact) => (
            <ContactRow
              key={contact.id}
              contact={contact}
              canEdit={canEdit}
              canViewDocuments={canViewDocuments}
              canMoveToOpportunity={canMoveToOpportunity}
              canArchive={canArchive}
              canReassign={canReassign}
              onReassignBroker={onReassignBroker}
            />
          ))}
        </ul>
      </div>

      <TablePagination
        total={total}
        page={page}
        pages={pages}
        pageSize={pageSize}
        onPageChange={gotoPage}
        onPageSizeChange={changePageSize}
      />
    </>
  );
}
