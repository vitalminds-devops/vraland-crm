"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DatePicker } from "@/components/ui/date-picker";

/** A header date picker kept in a URL parameter, such as the date a document is printed with. */
export function UrlParamDate({
  name,
  label,
  value,
  placeholder,
}: {
  /** The parameter: `?date=…`. */
  name: string;
  /** For screen readers: "Date". */
  label: string;
  value: string;
  /** Shown while no date is picked: the document's own date. */
  placeholder?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="w-44">
      <DatePicker
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          const next = new URLSearchParams(params);
          if (event.target.value) next.set(name, event.target.value);
          else next.delete(name);
          router.replace(`${pathname}?${next}`, { scroll: false });
        }}
      />
    </div>
  );
}
