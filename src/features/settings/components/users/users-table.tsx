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
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { avatarSrc } from "@/features/account/lib/avatar";
import { TablePagination } from "@/components/ui/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RowActionsMenu, type MenuSection } from "@/components/ui/row-actions-menu";

import { DataAccessCell } from "./data-access-cell";
import { StatusBadge } from "./status-badge";
import { displayName, initialsOf, type UserRow } from "./user-types";
import { formatDate } from "@/features/contacts";
import { cn } from "@/lib/utils/cn";

/** Name, email, phone, role, can see, last sign-in, then actions; one grid so every row lines up. */
const tableGrid =
  "md:grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.8fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto] md:gap-x-6";
/** A header or row that takes its columns from the table grid. */
const subgridRow = "md:col-span-full md:grid md:grid-cols-subgrid";
const tableFrame = "overflow-hidden rounded-xl border border-border bg-card";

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
  isBusy?: boolean;
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
};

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
    <ul aria-busy="true" className={cn(tableFrame, "divide-y divide-border")}>
      {Array.from({ length: 6 }).map((_, index) => (
        <li key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="size-8 rounded-full" />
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
    <div className="rounded-xl border border-border/60 bg-card py-16">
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
  isBusy = false,
  page,
  pages,
  total,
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

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn(tableFrame, tableGrid)}>
        <div
          aria-hidden="true"
          className={cn(
            "hidden border-b border-border bg-muted/30 px-5 py-2.5 text-[12.5px] font-medium text-muted-foreground",
            subgridRow,
          )}
        >
          <span>Name</span>
          <span>Email</span>
          <span>Phone</span>
          <span>Role</span>
          <span>Can see</span>
          <span>Last sign-in</span>
          <span />
        </div>
        <ul aria-label="Users" className={cn("divide-y divide-border", subgridRow)}>
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            const isActive = user.status === "active";
            const roles = user.roles.map((role) => role.name).join(", ") || "No role";
            return (
              <li
                key={user.id}
                className={cn(
                  "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13px] transition-colors hover:bg-muted/30 md:px-5",
                  subgridRow,
                )}
              >
                <div className="flex min-w-0 basis-full items-center gap-3 md:basis-auto">
                  <InitialsAvatar
                    className={cn("size-8 shrink-0", !isActive && "opacity-60")}
                    initials={initialsOf(user)}
                    src={avatarSrc(user.id, user.avatarUrl)}
                  />
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "truncate text-sm font-semibold",
                        !isActive && "text-muted-foreground",
                      )}
                    >
                      {displayName(user)}
                    </p>
                    {!isActive && <StatusBadge value={user.status} className="mt-1" />}
                  </div>
                </div>
                <span className="min-w-0 truncate text-muted-foreground" title={user.email}>
                  <span className="sr-only">Email: </span>
                  {user.email || "No email"}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  <span className="sr-only">Phone: </span>
                  {user.phone || <span className="text-muted-foreground">No phone</span>}
                </span>
                <span className={cn("min-w-0 truncate", !isActive && "text-muted-foreground")}>
                  <span className="sr-only">Role: </span>
                  {roles}
                </span>
                <DataAccessCell scope={user.dataScope} />
                <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                  <span className="sr-only">Last sign-in: </span>
                  {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}
                </span>
                <div className="ml-auto flex items-center gap-2 md:ml-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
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
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <TablePagination
        total={total}
        page={page}
        pages={pages}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </TooltipProvider>
  );
}
