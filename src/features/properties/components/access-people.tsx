"use client";

import { ChevronRight, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { Paginator } from "@/components/ui/paginator";
import { RowActionsMenu } from "@/components/ui/row-actions-menu";
import { ToolbarSearch } from "@/components/ui/toolbar-helpers";
import { cn } from "@/lib/utils/cn";
import { grantSummary, initials } from "../lib/access-summary";

const PEOPLE_PER_PAGE = 8;

/** Header and rows share these columns on wide screens; the buttons column is fixed so they line up. */
const PEOPLE_GRID =
  "sm:grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_8.5rem] sm:items-center sm:gap-x-5";

export type AccessGrantEntry = {
  userId: string;
  firstName: string;
  lastName: string;
  isWholeProperty: boolean;
  floorCount: number;
  unitCount: number;
  parkingCount: number;
  heldBackCount: number;
};

/** Everyone who can see the property, with a search and, for granters, Give access. */
export function AccessPeople({
  grants,
  selectedUserId,
  readOnly,
  pending,
  onAdd,
  onChange,
  onRemove,
}: {
  grants: AccessGrantEntry[];
  selectedUserId: string | null;
  readOnly: boolean;
  pending: boolean;
  /** Left out when there is no one to give access to. */
  onAdd?: () => void;
  onChange: (userId: string) => void;
  onRemove: (userId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const search = query.trim().toLowerCase();
  const shown = search
    ? grants.filter((entry) =>
        `${entry.firstName} ${entry.lastName}`.toLowerCase().includes(search),
      )
    : grants;
  const pageCount = Math.max(1, Math.ceil(shown.length / PEOPLE_PER_PAGE));
  const current = Math.min(page, pageCount - 1);
  const pageRows = shown.slice(current * PEOPLE_PER_PAGE, (current + 1) * PEOPLE_PER_PAGE);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <ToolbarSearch
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            setPage(0);
          }}
          placeholder="Search people"
          aria-label="Search people with access"
        />
        {readOnly ? (
          <span className="text-[12.5px] text-muted-foreground">View only</span>
        ) : (
          onAdd && (
            <Button
              type="button"
              variant="primary"
              className="h-10 gap-2 max-sm:w-full"
              disabled={pending}
              onClick={onAdd}
            >
              <Plus aria-hidden="true" className="size-4" />
              Give access
            </Button>
          )
        )}
      </div>

      {!shown.length ? (
        <div className="rounded-xl border border-border/60 bg-card">
          <EmptyState icon={Users} title={grants.length ? "No matches" : "No one has access yet"} />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
          <div
            aria-hidden="true"
            className={cn(
              "hidden border-b border-border/60 px-5 py-3 text-[13px] text-muted-foreground",
              PEOPLE_GRID,
            )}
          >
            <span>Person</span>
            <span>Can see</span>
            <span />
          </div>
          <ul aria-label="People with access" className="divide-y divide-border/60">
            {pageRows.map((entry) => {
              const name = `${entry.firstName} ${entry.lastName}`;
              return (
                <li
                  key={entry.userId}
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-5",
                    PEOPLE_GRID,
                    entry.userId === selectedUserId && "bg-primary/5",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <InitialsAvatar initials={initials(entry)} className="size-8 text-[11px]" />
                    <span className="truncate text-[14px] font-semibold">{name}</span>
                  </div>
                  <p className="min-w-0 truncate text-[13px] text-muted-foreground max-sm:order-last max-sm:basis-full max-sm:pl-11">
                    {grantSummary(entry)}
                  </p>
                  {!readOnly && (
                    <div className="ml-auto flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={pending}
                        onClick={() => onChange(entry.userId)}
                        className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                      >
                        Change
                        <ChevronRight aria-hidden="true" className="size-3.5" />
                      </Button>
                      <RowActionsMenu
                        ariaLabel={`Actions for ${name}`}
                        sections={[
                          {
                            label: "",
                            items: [
                              {
                                label: "Remove access",
                                icon: <Trash2 />,
                                destructive: true,
                                disabled: pending,
                                onSelect: () => onRemove(entry.userId),
                              },
                            ],
                          },
                        ]}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Paginator
            page={current}
            pageCount={pageCount}
            onPageChange={setPage}
            total={shown.length}
            perPage={PEOPLE_PER_PAGE}
            noun="people"
            disabled={pending}
          />
        </div>
      )}
    </div>
  );
}
