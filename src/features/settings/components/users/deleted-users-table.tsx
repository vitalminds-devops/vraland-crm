"use client";

import { ArchiveRestore } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { ListCard } from "@/components/common/list-card";
import { EmptyState } from "@/components/ui/empty-state";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { notify } from "@/components/ui/toast";
import { ToolbarSearch } from "@/components/ui/toolbar-helpers";
import { formatDate, getInitials } from "@/features/contacts";

import { setUserDeleted } from "../../actions/settings.actions";

type DeletedUser = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  deletedAt: Date | null;
};

const nameOf = (user: DeletedUser) => `${user.firstName} ${user.lastName ?? ""}`.trim();

/** Soft-deleted accounts, each with a Restore button. */
export function DeletedUsersTable({ users }: { users: DeletedUser[] }) {
  const router = useRouter();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const shown = term
    ? users.filter((user) => `${nameOf(user)} ${user.email}`.toLowerCase().includes(term))
    : users;

  const restore = (user: DeletedUser) => {
    setRestoringId(user.id);
    startTransition(async () => {
      const result = await setUserDeleted({ id: user.id, deleted: false });
      setRestoringId(null);
      if (result.success) {
        notify(`${nameOf(user)} restored. Activate them to let them sign in.`, "success");
        router.refresh();
      } else {
        notify(result.error.message || "Couldn't restore the user.", "error");
      }
    });
  };

  if (users.length === 0)
    return (
      <div className="mt-6 rounded-xl border border-border/60 bg-card">
        <EmptyState icon={ArchiveRestore} title="No archived users" />
      </div>
    );
  return (
    <div className="mt-6 space-y-3">
      <ToolbarSearch
        value={query}
        onValueChange={setQuery}
        placeholder="Search archived users"
        aria-label="Search archived users"
      />
      {term && !shown.length && (
        <p className="py-6 text-center text-[13px] text-muted-foreground">No users match.</p>
      )}
      <ul className="space-y-3">
        {shown.map((user) => (
          <ListCard
            key={user.id}
            leading={
              <InitialsAvatar
                className="size-10"
                initials={getInitials(user.firstName, user.lastName ?? "")}
              />
            }
            title={nameOf(user)}
            meta={[
              user.email,
              `Archived ${user.deletedAt ? formatDate(user.deletedAt) : "on an unknown date"}`,
            ]}
            actions={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="gap-1.5"
                disabled={pending}
                onClick={() => restore(user)}
              >
                <ArchiveRestore aria-hidden="true" className="size-3.5" />
                {restoringId === user.id ? "Restoring…" : "Restore"}
              </Button>
            }
          />
        ))}
      </ul>
    </div>
  );
}
