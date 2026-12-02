import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

export const TABLE_PAGE_SIZES = [10, 25, 50, 100];

function pageWindow(current: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const list: (number | "gap")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) list.push("gap");
  for (let p = start; p <= end; p++) list.push(p);
  if (end < total - 1) list.push("gap");
  list.push(total);
  return list;
}

/** A borderless button inside the pager's one bordered group. */
const stepClass =
  "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30 sm:size-8";

type TablePaginationProps = {
  page: number;
  pages: number;
  pageSize: number;
  /** How many records the list has in all; shown as "Showing 1–10 of 23". */
  total: number;
  pageSizes?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
};

/**
 * "Showing 1–10 of 23" on the left; rows per page and one bordered group of page buttons on the
 * right. Nothing at all when every record fits at the smallest page size, since there is
 * nothing to page or resize. Phones get the count or "Page 2 of 5" with previous and next.
 */
export function TablePagination({
  page,
  pages,
  pageSize,
  total,
  pageSizes = TABLE_PAGE_SIZES,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  if (total <= Math.min(...pageSizes)) return null;
  const several = pages > 1;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-2 text-[13px]">
      <p className="text-muted-foreground tabular-nums">
        <span className={several ? "max-sm:hidden" : undefined}>
          Showing {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()}
        </span>
        {several && (
          <span className="sm:hidden">
            Page {page} of {pages}
          </span>
        )}
      </p>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-muted-foreground max-sm:hidden">
          Rows per page
          <NativeSelect
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 cursor-pointer rounded-lg border border-border shadow-xs dark:border-input dark:shadow-none hover:border-foreground/25 bg-card pl-2.5 text-[13px] text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/25"
            wrapperClassName="w-[4.5rem]"
            aria-label="Rows per page"
          >
            {pageSizes.map((size) => (
              <NativeSelectOption key={size} value={size}>
                {size}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        {several && (
          <nav
            className="flex items-center gap-0.5 rounded-lg border border-border shadow-xs dark:border-input dark:shadow-none bg-card p-0.5 max-sm:[&>[data-edge]]:hidden"
            aria-label="Pagination"
          >
            <button
              type="button"
              onClick={() => onPageChange(1)}
              disabled={page === 1}
              className={stepClass}
              aria-label="First page"
              data-edge
            >
              <ChevronsLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page === 1}
              className={stepClass}
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            {pageWindow(page, pages).map((item, index) =>
              item === "gap" ? (
                <span
                  key={`gap-${index}`}
                  className="px-1 text-muted-foreground max-sm:hidden"
                  aria-hidden="true"
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange(item)}
                  aria-current={item === page ? "page" : undefined}
                  className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 font-medium tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-none max-sm:hidden ${
                    item === page
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page === pages}
              className={stepClass}
              aria-label="Next page"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onPageChange(pages)}
              disabled={page === pages}
              className={stepClass}
              aria-label="Last page"
              data-edge
            >
              <ChevronsRight className="size-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
