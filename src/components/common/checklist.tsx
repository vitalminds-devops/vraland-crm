import { Check, Circle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** How many are done, as a thin green bar under a panel's header. */
export function ChecklistProgress({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className="mx-4 mb-1 h-1.5 overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full rounded-full bg-emerald-500"
        style={{ width: `${total ? (done / total) * 100 : 0}%` }}
      />
    </div>
  );
}

/** A titled part of a checklist ("Buyer requirements 2 of 8"), its rows underneath. */
export function ChecklistSection({
  title,
  done,
  total,
  children,
}: {
  title: string;
  done?: number;
  total?: number;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border/40 pb-2">
      <p className="flex justify-between px-4 pt-3 pb-1 text-[12px] text-muted-foreground">
        <span>{title}</span>
        {total !== undefined && <span className="tabular-nums">{`${done ?? 0} of ${total}`}</span>}
      </p>
      {children}
    </section>
  );
}

/** One item: a check when done (or `icon`), its name, and its action (Upload, View) on the right. */
export function ChecklistRow({
  label,
  done,
  icon,
  action,
}: {
  label: ReactNode;
  done: boolean;
  /** Replaces the check, for an item that is a file rather than a requirement. */
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="flex min-h-11 items-center gap-2.5 px-4 py-1.5 text-[13px]">
      {icon ??
        (done ? (
          <Check
            aria-hidden="true"
            className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          />
        ) : (
          <Circle aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/50" />
        ))}
      <span
        title={typeof label === "string" ? label : undefined}
        className={cn("min-w-0 flex-1 truncate", done && !icon && "text-muted-foreground")}
      >
        {label}
      </span>
      {!icon && <span className="sr-only">{done ? "Submitted" : "Not submitted"}</span>}
      {action}
    </li>
  );
}

/** Missing first: what still needs doing leads the list. */
export const missingFirst = <T extends { documentId: string | null }>(items: readonly T[]) =>
  [...items].sort((a, b) => Number(Boolean(a.documentId)) - Number(Boolean(b.documentId)));
