import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** A small pill of choices as links, the picked one shaded: "December | November | All time". */
export function SegmentedLinks({
  label,
  options,
}: {
  /** What the choices switch between, for screen readers. */
  label: string;
  options: readonly { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="inline-flex gap-0.5 rounded-lg border bg-card p-0.5">
      {options.map((option) => (
        <Link
          key={option.href}
          href={option.href}
          scroll={false}
          replace
          aria-current={option.active ? "true" : undefined}
          className={cn(
            "rounded-md px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
            option.active
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
