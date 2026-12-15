import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** A page's tabs as links, so each tab has its own address and the back button works. */
export function LinkTabs({
  label,
  tabs,
}: {
  /** What the tabs switch between, for screen readers. */
  label: string;
  tabs: readonly { href: string; label: string; active: boolean; count?: number }[];
}) {
  return (
    <nav
      aria-label={label}
      style={{ scrollbarWidth: "none" }}
      className="flex min-w-0 gap-1 overflow-x-auto overflow-y-hidden border-b border-border/60"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "shrink-0 border-b-2 px-3 py-2.5 text-[14px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring",
            tab.active
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className="ml-1.5 text-[12.5px] text-muted-foreground tabular-nums">
              {tab.count.toLocaleString()}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
