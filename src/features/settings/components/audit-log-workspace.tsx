"use client";

import { ChevronDown, FilterX, Pencil, Plus, RotateCcw, ScrollText, Trash2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Timeline, TimelineVerb } from "@/components/common/timeline";
import { DatePicker } from "@/components/ui/date-picker";
import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination } from "@/components/ui/table-pagination";
import { Select, ToolbarSearch } from "@/components/ui/toolbar-helpers";
import { Toolbar } from "@/components/ui/toolbar";

import { auditActionCopy, auditEntityLabel } from "../lib/audit-labels";

/** A marker icon per kind of change; anything else gets the log icon. */
const actionIcon: Record<string, ReactNode> = {
  create: <Plus />,
  update: <Pencil />,
  delete: <Trash2 />,
  restore: <RotateCcw />,
};

/** One row, already flattened and formatted on the server. */
export type AuditRow = {
  id: number;
  action: string;
  entityType: string;
  entityId: string | null;
  actorName: string;
  actorEmail: string | null;
  /** When it happened, as an ISO timestamp; the timeline shows it in Manila time. */
  occurredAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  /** Human name taken from the logged values (code, name, title...). */
  recordName: string | null;
  /** Comma-separated field labels, or "—" when there are none. */
  changedFields: string;
  /** null = the field wasn't logged on that side. */
  changes: { field: string; before: string | null; after: string | null }[];
};

export type AuditFilterState = {
  search: string;
  action: string;
  entityType: string;
  actorUserId: string;
  from: string;
  to: string;
};

export type AuditLogWorkspaceProps = {
  rows: AuditRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  filters: AuditFilterState;
  actions: string[];
  entityTypes: string[];
  actors: { id: string; name: string; email: string }[];
  pageSizes: readonly number[];
};

export function AuditLogWorkspace({
  rows,
  total,
  page,
  pageSize,
  pageCount,
  filters,
  actions,
  entityTypes,
  actors,
  pageSizes,
}: AuditLogWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState(filters.search);
  const [openId, setOpenId] = useState<number | null>(null);

  const apply = useCallback(
    (patch: Record<string, string>, resetPage = true) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (resetPage) next.delete("page");
      const query = next.toString();
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, {
          scroll: false,
        });
      });
    },
    [pathname, router, searchParams],
  );

  const firstSearch = useRef(true);
  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false;
      return;
    }
    if (search === filters.search) return;
    const timer = window.setTimeout(() => apply({ search }), 350);
    return () => window.clearTimeout(timer);
  }, [search, filters.search, apply]);

  const [syncedSearch, setSyncedSearch] = useState(filters.search);
  if (filters.search !== syncedSearch) {
    setSyncedSearch(filters.search);
    setSearch(filters.search);
  }

  const dirty =
    filters.search !== "" ||
    filters.action !== "" ||
    filters.entityType !== "" ||
    filters.actorUserId !== "" ||
    filters.from !== "" ||
    filters.to !== "";

  const clear = () => {
    setSearch("");
    apply(
      {
        search: "",
        action: "",
        entityType: "",
        actor: "",
        from: "",
        to: "",
      },
      true,
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Toolbar>
          <ToolbarSearch
            name="search"
            value={search}
            onValueChange={setSearch}
            aria-label="Search the activity log"
            placeholder="Search logs"
          />
          <Select
            name="action"
            aria-label="Filter by action"
            value={filters.action}
            onChange={(event) => apply({ action: event.target.value })}
          >
            <option value="">All actions</option>
            {actions.map((action) => (
              <option key={action} value={action}>
                {auditActionCopy(action).label}
              </option>
            ))}
          </Select>
          <Select
            name="entity"
            aria-label="Filter by record type"
            value={filters.entityType}
            onChange={(event) => apply({ entity: event.target.value })}
          >
            <option value="">All record types</option>
            {entityTypes.map((entityType) => (
              <option key={entityType} value={entityType}>
                {auditEntityLabel(entityType)}
              </option>
            ))}
          </Select>
          <Select
            name="actor"
            aria-label="Filter by person"
            value={filters.actorUserId}
            onChange={(event) => apply({ actor: event.target.value })}
          >
            <option value="">Anyone</option>
            {actors.map((actor) => (
              <option key={actor.id} value={actor.id}>
                {actor.name}
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            From
            <DatePicker
              name="from"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => apply({ from: event.target.value })}
              className="h-9 rounded-lg border border-border/60 bg-background px-2 text-sm text-foreground outline-none transition-all hover:border-border focus-visible:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            To
            <DatePicker
              name="to"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => apply({ to: event.target.value })}
              className="h-9 rounded-lg border border-border/60 bg-background px-2 text-sm text-foreground outline-none transition-all hover:border-border focus-visible:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </label>
          {dirty && (
            <Button type="button" variant="ghost" onClick={clear}>
              <FilterX className="h-4 w-4" aria-hidden="true" />
              Clear
            </Button>
          )}
          <span className="sr-only" aria-live="polite">
            {isPending ? "Loading activity" : `Showing ${rows.length} of ${total} entries`}
          </span>
        </Toolbar>
      </div>

      <div className="rounded-xl border border-border/60 bg-card px-3">
        {rows.length === 0 ? (
          <EmptyState icon={ScrollText} title={dirty ? "No matches" : "No activity yet"} />
        ) : (
          <Timeline
            className={`-mx-3 ${isPending ? "opacity-60" : ""}`}
            visible={null}
            entries={rows.map((row) => {
              const action = auditActionCopy(row.action);
              const open = openId === row.id;
              return {
                id: row.id,
                at: row.occurredAt,
                icon: actionIcon[row.action.toLowerCase()] ?? <ScrollText />,
                tone: action.tone,
                title: (
                  <>
                    <TimelineVerb tone={action.tone}>{action.label}</TimelineVerb>{" "}
                    {auditEntityLabel(row.entityType).toLowerCase()}
                    {(row.recordName || row.entityId) && (
                      <>
                        {" "}
                        <strong className="font-semibold">
                          {row.recordName ?? row.entityId?.slice(0, 8)}
                        </strong>
                      </>
                    )}
                  </>
                ),
                meta: (
                  <>
                    by <span title={row.actorEmail ?? undefined}>{row.actorName}</span>
                    {row.changedFields !== "—" && ` · Changed: ${row.changedFields}`}
                  </>
                ),
                children:
                  row.changes.length > 0 ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpenId(open ? null : row.id)}
                        className="mt-1 inline-flex items-center gap-1 rounded-sm text-[12.5px] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {open ? "Hide" : "View"}
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      {open && (
                        <div className="mt-2 max-w-2xl rounded-lg bg-muted/60 px-3 py-2 text-xs">
                          <dl className="space-y-1.5">
                            {row.changes.map((change) => (
                              <div
                                key={change.field}
                                className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[10rem_minmax(0,1fr)]"
                              >
                                <dt className="font-medium text-foreground">{change.field}</dt>
                                <dd className="min-w-0 break-words">
                                  {change.before !== null && (
                                    <span className="text-muted-foreground line-through decoration-muted-foreground/40">
                                      {change.before}
                                    </span>
                                  )}
                                  {change.before !== null && change.after !== null && (
                                    <span
                                      aria-hidden="true"
                                      className="px-1.5 text-muted-foreground"
                                    >
                                      →
                                    </span>
                                  )}
                                  {change.after !== null && (
                                    <span className="text-foreground">{change.after}</span>
                                  )}
                                </dd>
                              </div>
                            ))}
                          </dl>
                          {(row.ipAddress || row.actorEmail) && (
                            <p className="mt-2 text-[11px] text-muted-foreground">
                              {[row.actorEmail, row.ipAddress && `IP ${row.ipAddress}`]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  ) : undefined,
              };
            })}
          />
        )}

        {rows.length > 0 && (
          <TablePagination
            total={total}
            page={page}
            pages={pageCount}
            pageSize={pageSize}
            pageSizes={[...pageSizes]}
            onPageChange={(next) => apply({ page: String(next) }, false)}
            onPageSizeChange={(size) => apply({ pageSize: String(size), page: "" })}
          />
        )}
      </div>
    </div>
  );
}
