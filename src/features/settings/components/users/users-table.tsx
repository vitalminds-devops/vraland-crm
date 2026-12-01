"use client";

import {
  Eye,
  Files,
  Fingerprint,
  Mail,
  Network,
  Pencil,
  Phone,
  Search,
  Archive,
  UserCheck,
  UserX,
} from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { ListCard } from "@/components/common/list-card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { avatarSrc } from "@/features/account/lib/avatar";
import { TablePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RowActionsMenu, type MenuSection } from "@/components/ui/row-actions-menu";

import { DataAccessCell } from "./data-access-cell";
import { RoleChips } from "./role-chips";
import { StatusBadge } from "./status-badge";
import { displayName, initialsOf, type UserRow } from "./user-types";
import { formatDate } from "@/features/contacts";

export type SortKey = "name" | "status";
export type SortDir = "asc" | "desc";

export type UsersTableProps = {
  users: UserRow[];
  /** The signed-in user's own id, so their row can be made read-only. */
  currentUserId: string;
  isLoading?: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onCreateUser?: () => void;
  onEdit: (user: UserRow) => void;
  onViewProfile: (user: UserRow) => void;
  onDeactivate: (user: UserRow) => void;
  onReactivate: (user: UserRow) => void;
  /** Set only when the viewer holds `users.delete`. */
  onDelete?: (user: UserRow) => void;
  onCopyEmail: (user: UserRow) => void;
  onCopyId: (user: UserRow) => void;
  onCopyPhone: (user: UserRow) => void;
  sortKey: SortKey | null;
  sortDir: SortDir;
  onSortChange: (key: SortKey, dir: SortDir) => void;
  isBusy?: boolean;
  page: number;
  pages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
};

/** The orders the Sort menu offers. */
const sortOptions = [
  { value: "name:asc", label: "Name A–Z" },
  { value: "name:desc", label: "Name Z–A" },
  { value: "status:asc", label: "Status" },
] as const;

function buildUserMenuSections({
  user,
  currentUserId,
  onEdit,
  onViewProfile,
  onCopyEmail,
  onCopyId,
  onCopyPhone,
  onDeactivate,
  onReactivate,
  onDelete,
  isBusy,
}: {
  user: UserRow;
  currentUserId: string;
  onEdit: (user: UserRow) => void;
  onViewProfile: (user: UserRow) => void;
  onCopyEmail: (user: UserRow) => void;
  onCopyId: (user: UserRow) => void;
  onCopyPhone: (user: UserRow) => void;
  onDeactivate: (user: UserRow) => void;
  onReactivate: (user: UserRow) => void;
  onDelete?: (user: UserRow) => void;
  isBusy?: boolean;
}): MenuSection[] {
  const isActive = user.status === "active";
  const isSelf = user.id === currentUserId;

  const sections: MenuSection[] = [
    {
      label: "View",
      items: [
        {
          label: "View profile",
          icon: <Eye />,
          onSelect: () => onViewProfile(user),
        },
        {
          label: "Documents",
          icon: <Files />,
          href: `/settings/users/${user.id}/documents`,
          asChild: true,
          badge: user.documents.length > 0 ? user.documents.length : undefined,
        },
        {
          label: "Find in organization chart",
          icon: <Network />,
          href: "/settings/users/organization-chart",
          asChild: true,
        },
      ],
    },
    {
      label: "Contact",
      items: [
        {
          label: "Email user",
          icon: <Mail />,
          href: `mailto:${user.email}`,
          asChild: true,
        },
        {
          label: "Copy email",
          icon: <Mail />,
          onSelect: () => onCopyEmail(user),
        },
        ...(user.phone
          ? [
              {
                label: "Call",
                icon: <Phone />,
                href: `tel:${user.phone.replaceAll(/[^+\d]/g, "")}`,
                asChild: true,
              },
              {
                label: "Copy phone",
                icon: <Phone />,
                onSelect: () => onCopyPhone(user),
              },
            ]
          : []),
        {
          label: "Copy user ID",
          icon: <Fingerprint />,
          onSelect: () => onCopyId(user),
        },
      ],
    },
  ];

  if (!isSelf)
    sections.push({
      label: "",
      items: [
        {
          label: "Edit",
          icon: <Pencil />,
          onSelect: () => onEdit(user),
        },
        {
          label: isActive ? "Deactivate" : "Reactivate",
          icon: isActive ? <UserX /> : <UserCheck />,
          onSelect: () => (isActive ? onDeactivate(user) : onReactivate(user)),
          disabled: isBusy,
          destructive: isActive,
        },
        ...(onDelete
          ? [
              {
                label: "Archive user",
                icon: <Archive />,
                onSelect: () => onDelete(user),
                disabled: isBusy,
                destructive: true,
              },
            ]
          : []),
      ],
    });

  return sections;
}

function ListSkeleton() {
  return (
    <ul aria-busy="true" className="space-y-3 p-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <li
          key={index}
          className="flex items-center gap-4 rounded-xl border border-border/60 bg-card px-5 py-4"
        >
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64" />
          </div>
          <Skeleton className="h-8 w-20 rounded-lg" />
        </li>
      ))}
    </ul>
  );
}

function EmptyTable({
  hasActiveFilters,
  onClearFilters,
  onCreateUser,
}: {
  hasActiveFilters: boolean;
  onClearFilters?: () => void;
  onCreateUser?: () => void;
}) {
  return (
    <div className="py-16">
      <EmptyState
        icon={hasActiveFilters ? Search : UserX}
        title={hasActiveFilters ? "No matches" : "No users yet"}
        action={
          hasActiveFilters ? (
            <Button type="button" variant="secondary" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button type="button" variant="primary" onClick={onCreateUser}>
              Create user
            </Button>
          )
        }
      />
    </div>
  );
}

export function UsersTable({
  users,
  currentUserId,
  isLoading = false,
  hasActiveFilters = false,
  onClearFilters,
  onCreateUser,
  onEdit,
  onViewProfile,
  onDeactivate,
  onReactivate,
  onDelete,
  onCopyEmail,
  onCopyId,
  onCopyPhone,
  sortKey,
  sortDir,
  onSortChange,
  isBusy = false,
  page,
  pages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: UsersTableProps) {
  if (isLoading) {
    return <ListSkeleton />;
  }

  if (users.length === 0) {
    return (
      <EmptyTable
        hasActiveFilters={hasActiveFilters}
        onClearFilters={onClearFilters}
        onCreateUser={onCreateUser}
      />
    );
  }

  const currentSort = `${sortKey ?? "name"}:${sortDir}`;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex justify-end px-3 pt-3">
        <NativeSelect
          aria-label="Sort users"
          value={
            sortOptions.some((option) => option.value === currentSort) ? currentSort : "name:asc"
          }
          onChange={(event) => {
            const [key, dir] = event.target.value.split(":") as [SortKey, SortDir];
            onSortChange(key, dir);
          }}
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
      <ul aria-label="Users" className="space-y-3 p-3">
        {users.map((user) => {
          const isSelf = user.id === currentUserId;
          return (
            <ListCard
              key={user.id}
              leading={
                <InitialsAvatar
                  className="size-10"
                  initials={initialsOf(user)}
                  src={avatarSrc(user.id, user.avatarUrl)}
                />
              }
              title={displayName(user)}
              badge={
                <>
                  <StatusBadge value={user.status} />
                  <RoleChips roles={user.roles} />
                </>
              }
              meta={[
                user.email || "No email",
                user.phone || "No phone",
                <DataAccessCell key="access" scope={user.dataScope} />,
                `Last sign-in: ${user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}`,
              ]}
              actions={
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="bg-primary/10 text-primary hover:bg-primary/15"
                    onClick={() => (isSelf ? onViewProfile(user) : onEdit(user))}
                  >
                    {isSelf ? "View profile" : "Edit"}
                  </Button>
                  <RowActionsMenu
                    ariaLabel={`Actions for ${displayName(user)}`}
                    sections={buildUserMenuSections({
                      user,
                      currentUserId,
                      onEdit,
                      onViewProfile,
                      onCopyEmail,
                      onCopyId,
                      onCopyPhone,
                      onDeactivate,
                      onReactivate,
                      onDelete,
                      isBusy,
                    })}
                  />
                </>
              }
            />
          );
        })}
      </ul>

      <TablePagination
        page={page}
        pages={pages}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </TooltipProvider>
  );
}
