"use client";

import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Layers } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Picks the bill lines merged onto one computation sheet: one, several or all. */
export function SheetLinesPicker({
  options,
  value,
}: {
  options: readonly { id: string; label: string }[];
  value: readonly string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const show = (ids: readonly string[]) =>
    router.replace(`${pathname}?${new URLSearchParams(ids.map((id) => ["line", id]))}`, {
      scroll: false,
    });
  const first = options.find((option) => value.includes(option.id));
  const summary =
    value.length === options.length && value.length > 1
      ? "All merged"
      : value.length > 1
        ? `${first?.label} + ${value.length - 1} more`
        : (first?.label ?? "Pick");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Lines on this sheet"
          className="group flex h-10 max-w-64 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm shadow-xs outline-none transition-colors hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-primary/25"
        >
          <Layers aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{summary}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-64 rounded-lg p-1">
        {options.map((option) => {
          const checked = value.includes(option.id);
          return (
            <DropdownMenuCheckboxItem
              key={option.id}
              checked={checked}
              // The last line stays: a sheet shows at least one.
              disabled={checked && value.length === 1}
              // Stays open so several lines can be ticked in a row.
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(next) =>
                show(
                  options
                    .filter((each) => (each.id === option.id ? next : value.includes(each.id)))
                    .map(({ id }) => id),
                )
              }
              className="min-h-9 cursor-pointer"
            >
              <span className="truncate">{option.label}</span>
            </DropdownMenuCheckboxItem>
          );
        })}
        {options.length > 2 && value.length < options.length && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="min-h-9 cursor-pointer pl-8"
              onSelect={() => show(options.map(({ id }) => id))}
            >
              Merge all
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
