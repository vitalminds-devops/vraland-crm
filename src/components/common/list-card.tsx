import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type ListCardTone = "blue" | "navy" | "amber" | "green" | "red" | "purple" | "gray";

/**
 * Tile colours: the brand ramp (violet, navy, blue) for kinds of record, and quiet status
 * colours for states. A hairline border and a light tint, not a pastel block.
 */
const tileTone: Record<ListCardTone, string> = {
  purple: "border-brand-1/15 bg-brand-1/[0.06] text-brand-1",
  navy: "border-brand-2/15 bg-brand-2/[0.06] text-brand-2",
  blue: "border-brand-4/20 bg-brand-4/[0.07] text-brand-4",
  green: "border-emerald-700/15 bg-emerald-700/[0.06] text-emerald-700 dark:text-emerald-400",
  amber: "border-amber-700/15 bg-amber-700/[0.06] text-amber-700 dark:text-amber-400",
  red: "border-red-700/15 bg-red-700/[0.06] text-red-700 dark:text-red-400",
  gray: "border-border bg-muted/50 text-muted-foreground",
};

/** A number on the right of a card: "128 of 128 units free", a bar, and a short note. */
export type ListCardFigure = {
  value: ReactNode;
  /** Small text on the figure's right, such as "10 floors". */
  aside?: ReactNode;
  /** How full the bar is, 0 to 1; no bar when left out. */
  progress?: number;
  note?: ReactNode;
};

/**
 * One record in a list, as a card: an icon tile, the title with its badge, a detail line, an
 * optional figure and the row's buttons. The whole card opens `href` when given (a task has no
 * page of its own); the buttons sit above it.
 */
export function ListCard({
  href,
  label,
  icon: Icon,
  leading,
  tone = "gray",
  title,
  badge,
  meta,
  figure,
  actions,
}: {
  href?: string;
  /** What opening the card does, for screen readers: "Open Pavilion". Needed with `href`. */
  label?: string;
  /** The tile's icon; or pass `leading`, such as a person's avatar, instead. */
  icon?: LucideIcon;
  leading?: ReactNode;
  tone?: ListCardTone;
  title: ReactNode;
  badge?: ReactNode;
  /** Short pieces under the title, shown with dividers between them. */
  meta?: ReactNode[];
  figure?: ListCardFigure;
  actions?: ReactNode;
}) {
  const details = meta?.filter(Boolean) ?? [];
  return (
    <li
      className={cn(
        "group relative flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border/60 bg-card px-4 py-4 transition-colors sm:px-5",
        href && "hover:border-primary/30 hover:bg-muted/20",
      )}
    >
      {href && (
        <Link
          href={href}
          aria-label={label}
          className="absolute inset-0 z-0 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      )}
      {leading ?? (
        <span
          aria-hidden="true"
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-lg border",
            tileTone[tone],
          )}
        >
          {Icon && <Icon className="size-[18px]" strokeWidth={1.75} />}
        </span>
      )}
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2
            className={cn(
              "min-w-0 text-[15px] leading-6 font-semibold tracking-tight break-words",
              href && "group-hover:text-primary",
            )}
          >
            {title}
          </h2>
          {badge}
        </div>
        {details.length > 0 && (
          <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] leading-5 text-muted-foreground">
            {details.map((item, index) => (
              <span key={index} className="relative z-10 inline-flex min-w-0 items-center gap-1">
                {item}
              </span>
            ))}
          </p>
        )}
      </div>
      {figure && (
        <div className="w-full shrink-0 sm:w-56">
          <div className="flex items-baseline justify-between gap-2 text-[13px] tabular-nums">
            <span className="text-muted-foreground">{figure.value}</span>
            {figure.aside && (
              <span className="shrink-0 text-[12px] text-muted-foreground">{figure.aside}</span>
            )}
          </div>
          {figure.progress !== undefined && (
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(Math.max(0, Math.min(1, figure.progress)) * 100)}
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.max(0, Math.min(1, figure.progress)) * 100}%` }}
              />
            </div>
          )}
          {figure.note && <p className="mt-1 text-[12px] text-muted-foreground">{figure.note}</p>}
        </div>
      )}
      {actions && (
        <div className="relative z-10 ml-auto flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </li>
  );
}
