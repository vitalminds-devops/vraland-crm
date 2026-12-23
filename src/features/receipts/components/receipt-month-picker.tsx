"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/toolbar-helpers";
import { receiptMonths } from "../lib/receipt";

/** Which month the AR names, kept in `?month=` beside its other choices (date, lines). */
export function ReceiptMonthPicker({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Select
      aria-label="Month on the AR"
      value={value}
      onChange={(event) => {
        const next = new URLSearchParams(params);
        if (event.target.value === "due") next.set("month", "due");
        else next.delete("month");
        router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
      }}
    >
      {receiptMonths.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </Select>
  );
}
