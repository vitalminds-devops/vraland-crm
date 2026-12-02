"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/toolbar-helpers";

/**
 * A list's Sort menu for its header line. Each option's value is "key:dir" as the server reads
 * the `sort` and `dir` parameters; "" is the list's own default order. Changing it starts again
 * from the first page.
 */
export function UrlSortSelect({
  label,
  options,
}: {
  /** For screen readers: "Sort contacts". */
  label: string;
  options: readonly { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = params.get("sort");
  const current = sort ? `${sort}:${params.get("dir") === "desc" ? "desc" : "asc"}` : "";

  const change = (value: string) => {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    const [key, dir] = value.split(":");
    if (key) {
      next.set("sort", key);
      next.set("dir", dir ?? "asc");
    } else {
      next.delete("sort");
      next.delete("dir");
    }
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <Select
      aria-label={label}
      value={options.some((option) => option.value === current) ? current : ""}
      onChange={(event) => change(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
