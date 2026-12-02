import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils/cn";
import { FilterForm } from "./filter-form";

const fieldClass =
  "w-full rounded-lg border border-border shadow-xs dark:border-input dark:shadow-none hover:border-foreground/25 bg-card px-3 py-2 text-sm outline-none transition-all placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-primary/25";

/** A drop-down filter in the toolbar; picking an option applies it at once. */
export type ToolbarSelect = {
  name: string;
  /** For screen readers: "Status". */
  label: string;
  value?: string;
  /** The first option, which clears the filter: "All statuses". Leave out for a choice with no "all". */
  allLabel?: string;
  options: readonly { value: string; label: string }[];
  /** Tailwind width class; "w-36" when left out. */
  width?: string;
};

/**
 * A list's header on one line: search, drop-down filters, then filter chips. It wraps on
 * narrow screens. `keep` holds filters set outside the form (the chips), so searching keeps them.
 */
export function ListToolbar({
  search,
  keep,
  selects = [],
  chips,
  className,
}: {
  search: { value?: string; placeholder: string; label: string };
  keep?: Record<string, string | undefined>;
  selects?: ToolbarSelect[];
  /** A `FilterChips`, shown after the form. */
  chips?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <FilterForm className="flex min-w-0 flex-1 basis-72 flex-wrap items-center gap-2">
        {Object.entries(keep ?? {}).map(([name, value]) =>
          value ? <input key={name} type="hidden" name={name} value={value} /> : null,
        )}
        <label className="relative min-w-0 flex-1 basis-48">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            name="search"
            aria-label={search.label}
            defaultValue={search.value}
            placeholder={search.placeholder}
            className={cn(fieldClass, "pl-9")}
          />
        </label>
        {selects.map((select) => (
          <NativeSelect
            key={select.name}
            name={select.name}
            aria-label={select.label}
            defaultValue={select.value ?? ""}
            className={cn(fieldClass, "pr-9")}
            wrapperClassName={cn("shrink-0", select.width ?? "w-36")}
          >
            {select.allLabel !== undefined && (
              <NativeSelectOption value="">{select.allLabel}</NativeSelectOption>
            )}
            {select.options.map((option) => (
              <NativeSelectOption key={option.value} value={option.value}>
                {option.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ))}
      </FilterForm>
      {chips}
    </div>
  );
}
