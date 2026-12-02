import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Rows for a list inside a section or panel, where a bordered card would nest. Scrolls past
 * about eight rows, with an optional caption strip such as a row count underneath.
 */
export function RowList({ footer, children }: { footer?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <ul className="max-h-[420px] divide-y divide-border/40 overflow-auto">{children}</ul>
      {footer ? (
        <div className="border-t border-border/40 pt-3 text-xs text-muted-foreground">{footer}</div>
      ) : null}
    </div>
  );
}

/**
 * One record in a `RowList`: the title with its badges, a detail line, something on the right
 * (a figure or a date) and the row's buttons. The whole row opens `href` when given.
 */
export function ListRow({
  href,
  label,
  title,
  badge,
  meta,
  aside,
  actions,
  muted = false,
  children,
}: {
  href?: string;
  /** What opening the row does, for screen readers. Needed with `href`. */
  label?: string;
  title: ReactNode;
  badge?: ReactNode;
  /** Short pieces under the title, shown with gaps between them. */
  meta?: ReactNode[];
  aside?: ReactNode;
  actions?: ReactNode;
  /** Greys the title, for a record the viewer can't see. */
  muted?: boolean;
  /** Full-width content under the row, such as details opened in place. */
  children?: ReactNode;
}) {
  const details = meta?.filter(Boolean) ?? [];
  return (
    <li
      className={cn(
        "group relative flex flex-wrap items-center gap-x-4 gap-y-2 px-1 py-3",
        href && "hover:bg-muted/30",
      )}
    >
      {href && (
        <Link
          href={href}
          aria-label={label}
          className="absolute inset-0 z-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      )}
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "min-w-0 text-[14px] font-medium break-words",
              muted && "text-muted-foreground",
              href && "group-hover:text-primary",
            )}
          >
            {title}
          </span>
          {badge}
        </div>
        {details.length > 0 && (
          <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted-foreground">
            {details.map((item, index) => (
              <span key={index} className="relative z-10 min-w-0 break-words">
                {item}
              </span>
            ))}
          </p>
        )}
      </div>
      {aside ? (
        <div className="shrink-0 text-right text-[13px] text-muted-foreground tabular-nums">
          {aside}
        </div>
      ) : null}
      {actions ? <div className="relative z-10 shrink-0">{actions}</div> : null}
      {children ? <div className="relative z-10 basis-full">{children}</div> : null}
    </li>
  );
}
