"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * A Dashboard list that stays the same height however many records there are: the first `step`
 * rows, then "Show N more" to add the next ones.
 */
export function ShowMore({
  rows,
  step = 6,
  className,
  footer,
}: {
  /** Each row as an `<li>`, newest or most urgent first. */
  rows: ReactNode[];
  step?: number;
  className?: string;
  /** Shown under the list once every row is out, such as a link to the full page. */
  footer?: ReactNode;
}) {
  const [limit, setLimit] = useState(step);
  const more = rows.length - Math.min(limit, rows.length);
  return (
    <>
      <ul className={cn("divide-y divide-border/60", className)}>{rows.slice(0, limit)}</ul>
      {(more > 0 || footer) && (
        <div className="border-t border-border/60 py-2.5 text-center">
          {more > 0 ? (
            <button
              type="button"
              onClick={() => setLimit((current) => current + step)}
              className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              Show {Math.min(more, step)} more
            </button>
          ) : (
            footer
          )}
        </div>
      )}
    </>
  );
}
