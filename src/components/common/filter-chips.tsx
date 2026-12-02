import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/**
 * A list's filter as chips with counts: "All types 2 · Condominium 1". Each chip is a link that
 * keeps the other filters and starts again from the first page.
 */
export function FilterChips({
  name,
  label,
  allLabel,
  value,
  options,
  query,
}: {
  /** The search parameter the chips set, such as "type". */
  name: string;
  /** What the chips filter, for screen readers: "Property type". */
  label: string;
  allLabel: string;
  value: string | undefined;
  options: { value: string; label: string; count: number }[];
  /** The list's other filters, kept on every chip. */
  query: Record<string, string | undefined>;
}) {
  const href = (next: string | undefined) => {
    const params = new URLSearchParams();
    for (const [key, current] of Object.entries({ ...query, [name]: next }))
      if (current) params.set(key, current);
    return params.size ? `?${params}` : "?";
  };
  const total = options.reduce((sum, option) => sum + option.count, 0);
  const chips = [{ value: undefined, label: allLabel, count: total }, ...options];
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => {
        const active = (chip.value ?? "") === (value ?? "");
        return (
          <Link
            key={chip.value ?? "all"}
            href={href(chip.value)}
            aria-current={active ? "true" : undefined}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium whitespace-nowrap transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground shadow-xs hover:bg-muted dark:border-input dark:shadow-none",
            )}
          >
            {chip.label}
            <span className={cn("tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>
              {chip.count}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
