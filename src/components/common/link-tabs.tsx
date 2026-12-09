import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/** A page's tabs as links, so each tab has its own address and the back button works. */
export function LinkTabs({
  label,
  tabs,
}: {
  /** What the tabs switch between, for screen readers. */
  label: string;
  tabs: readonly { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex gap-1 border-b border-border/60">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 py-2.5 text-[14px] font-medium transition-colors",
            tab.active
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
