"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/toolbar-helpers";

/** The address's other choices kept, this one set. */
const withParam = (params: URLSearchParams, name: string, value: string) => {
  const next = new URLSearchParams(params);
  next.set(name, value);
  return next;
};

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
  const params = useSearchParams();
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(event) =>
        router.replace(`${pathname}?${withParam(params, name, event.target.value)}`, {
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
