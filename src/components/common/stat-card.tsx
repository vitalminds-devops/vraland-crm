import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/**
 * The summary figures at the top of a page: one bordered strip, each figure divided from the
 * next, wrapping onto more rows on narrow screens. Put `StatCard`s inside.
 */
export function StatStrip({
  label = "Summary",
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn("overflow-hidden rounded-xl border border-border bg-card", className)}
    >
      {/* Each figure draws its left and top line; pulling the row 1px up and left hides the
          ones on the outer edge, so dividers show only between figures, at any column count,
          and figures stretch to fill every row. */}
      <div className="-mt-px -ml-px flex flex-wrap">{children}</div>
    </section>
  );
}

/** A zero amount or count: shown muted so the figures that matter stand out. */
const isZero = (value: string) => /^[^\d-]*0(\.0+)?$/.test(value.trim());

/** One figure in a `StatStrip`: its label (and a muted qualifier), the value large, and context. */
export function StatCard({
  label,
  qualifier,
  value,
  detail,
  trend,
  href,
  active = false,
}: {
  label: string;
  /** Muted after the label: "all time", "Dec". */
  qualifier?: string;
  value: string;
  detail: string;
  /** Kept for callers; strips carry no icons. */
  icon?: ComponentType<{ className?: string }>;
  /** Percentage change against the previous period; `null` means "no baseline". */
  trend?: number | null;
  /** Where the figure comes from, when the viewer may open it. */
  href?: string;
  /** Marks the figure as the filter currently applied to the list below it. */
  active?: boolean;
}) {
  const body = (
    <>
      <span className="block text-[13.5px] text-foreground">
        {label}
        {qualifier && <span className="text-muted-foreground"> · {qualifier}</span>}
      </span>
      <span
        className={cn(
          "mt-1 block text-[22px] leading-tight font-semibold break-words tabular-nums",
          isZero(value) && "text-muted-foreground/70",
        )}
      >
        {value}
      </span>
      <span className="mt-1 flex min-w-0 items-center gap-2 text-[12.5px] text-muted-foreground tabular-nums">
        {trend !== undefined && <TrendPill trend={trend} />}
        <span className="min-w-0">{detail}</span>
      </span>
    </>
  );
  const cell = cn(
    "relative min-w-0 flex-[1_1_10rem] border-t border-l border-border px-4 py-4 sm:px-5",
    // The filter in use: tinted, with a line along its foot.
    active &&
      "bg-primary/5 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary",
  );

  return href ? (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        cell,
        "transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={cell}>{body}</div>
  );
}

function TrendPill({ trend }: { trend: number | null }) {
  if (trend === null)
    return (
      <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        New
      </span>
    );
  return (
    <span
      className={cn(
        "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
        trend === 0
          ? "bg-muted text-muted-foreground"
          : trend > 0
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            : "bg-destructive/10 text-destructive",
      )}
    >
      {trend > 0 ? "+" : ""}
      {trend}%
    </span>
  );
}
