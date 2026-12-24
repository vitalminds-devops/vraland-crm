"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils/cn";
import { manilaToday } from "@/lib/utils/manila-time";
import type { BillLineKind } from "../lib/bill-line-kinds";

type Choice = {
  id: string;
  label: string;
  hint: string;
  /** What it adds to the export link. */
  extra: Record<string, string>;
};

const perBill: Choice[] = [
  { id: "all", label: "All bills", hint: "Total, paid and balance for every bill", extra: {} },
  {
    id: "downpayment",
    label: "Downpayment",
    hint: "Bills with a downpayment month paid",
    extra: { view: "downpayment" },
  },
  { id: "aging", label: "Aging", hint: "What is owed by days overdue", extra: { view: "aging" } },
];
const perItem: Choice[] = (
  [
    ["unit", "Units", "One row for each unit"],
    ["house_improvement", "House improvement", "One row for each House improvement"],
    ["parking", "Parking", "One row for each parking slot"],
  ] as const satisfies readonly (readonly [BillLineKind, string, string])[]
).map(([kind, label, hint]) => ({ id: kind, label, hint, extra: { kind } }));
const formats = [
  ["xlsx", "Excel"],
  ["csv", "CSV"],
] as const;

const groupLabel = "text-[12.5px] text-muted-foreground";

/**
 * Export bills as of a chosen day (today by default): pick what one row is, the file type, then
 * download. Every bill, Downpayment or Aging per bill; or units, House improvement or parking.
 */
export function BillingExportMenu({ query }: { query: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const [asOf, setAsOf] = useState("");
  const [picked, setPicked] = useState<Choice>(perBill[0]);
  const [format, setFormat] = useState<(typeof formats)[number][0]>("xlsx");
  const [lateOnly, setLateOnly] = useState(false);
  const href = `/api/billing/export?${new URLSearchParams({
    ...query,
    ...picked.extra,
    ...(asOf ? { asOf } : {}),
    ...(format === "csv" ? { format } : {}),
    ...(picked.id === "aging" && lateOnly ? { late: "1" } : {}),
  })}`;

  const option = (choice: Choice) => (
    <label
      key={choice.id}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors hover:bg-muted/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/25",
        picked.id === choice.id ? "border-primary bg-primary/[0.04]" : "border-border/70",
      )}
    >
      <input
        type="radio"
        name="billing-export"
        className="mt-1 size-4 accent-primary"
        checked={picked.id === choice.id}
        onChange={() => setPicked(choice)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium">{choice.label}</span>
        <span className="block text-[12.5px] text-muted-foreground">{choice.hint}</span>
      </span>
    </label>
  );

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="gap-2"
        onClick={() => {
          setAsOf(manilaToday());
          setOpen(true);
        }}
      >
        <Download aria-hidden="true" className="size-4" />
        Export
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Export bills" className="max-w-3xl">
        <div className="mt-4 grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Balances as of
            <DatePicker
              value={asOf}
              max={manilaToday()}
              onChange={(event) => setAsOf(event.target.value)}
            />
          </label>
          {/* The two kinds side by side, so the whole choice fits without scrolling. */}
          <div className="grid gap-4 md:grid-cols-2">
            <fieldset className="grid content-start gap-2">
              <legend className={cn(groupLabel, "mb-2")}>Per bill</legend>
              {perBill.map(option)}
              {picked.id === "aging" && (
                <label className="ml-10 flex items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={lateOnly}
                    onChange={(event) => setLateOnly(event.target.checked)}
                  />
                  Only bills that are late
                </label>
              )}
            </fieldset>
            <fieldset className="grid content-start gap-2">
              <legend className={cn(groupLabel, "mb-2")}>Per item</legend>
              {perItem.map(option)}
            </fieldset>
          </div>
          <div className="grid gap-1.5">
            <span className={groupLabel} id="billing-export-format">
              Format
            </span>
            <div
              role="radiogroup"
              aria-labelledby="billing-export-format"
              className="inline-flex w-fit rounded-lg border border-border/60 bg-muted/40 p-0.5"
            >
              {formats.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={format === value}
                  onClick={() => setFormat(value)}
                  className={cn(
                    "h-8 rounded-md px-4 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground",
                    format === value && "bg-card text-foreground shadow-sm",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 mt-1 flex justify-end gap-2 border-t border-border/60 bg-card/95 px-5 py-3 backdrop-blur">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <a href={href} onClick={() => setOpen(false)} className={buttonVariants()}>
              Export {picked.label.toLowerCase()}
            </a>
          </div>
        </div>
      </Modal>
    </>
  );
}
