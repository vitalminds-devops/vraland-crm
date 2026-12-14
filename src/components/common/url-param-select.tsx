"use client";

import { usePathname, useRouter } from "next/navigation";
import { Select } from "@/components/ui/toolbar-helpers";

/** A header menu that picks one thing by a URL parameter, such as which unit a contract is for. */
export function UrlParamSelect({
  name,
  label,
  options,
  value,
}: {
  /** The parameter: `?line=…`. */
  name: string;
  /** For screen readers: "Unit". */
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(event) =>
        router.replace(`${pathname}?${new URLSearchParams({ [name]: event.target.value })}`, {
          scroll: false,
        })
      }
    >
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
