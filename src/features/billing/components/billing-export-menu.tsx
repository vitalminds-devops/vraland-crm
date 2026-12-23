"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Modal } from "@/components/ui/modal";
import { manilaToday } from "@/lib/utils/manila-time";
import { billLineKindLabels, billLineKinds } from "../lib/bill-line-kinds";

const groupLabel = "text-[11px] font-medium uppercase tracking-wide text-muted-foreground";
const choiceClass =
  "flex h-10 items-center rounded-md px-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";

/**
 * Export as of a chosen day (today by default): every bill, Downpayment only or Aging, or only
 * units, House improvement or parking, one row per line.
 */
export function BillingExportMenu({ query }: { query: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const [asOf, setAsOf] = useState("");
  const href = (extra: Record<string, string> = {}) =>
    `/api/billing/export?${new URLSearchParams({ ...query, ...extra, ...(asOf ? { asOf } : {}) })}`;
  const choice = (label: string, extra?: Record<string, string>) => (
    <a href={href(extra)} className={choiceClass} onClick={() => setOpen(false)}>
      {label}
    </a>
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
      <Modal open={open} onOpenChange={setOpen} title="Export bills" className="max-w-sm">
        <div className="mt-4 grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            As of
            <DatePicker
              value={asOf}
              max={manilaToday()}
              onChange={(e) => setAsOf(e.target.value)}
            />
          </label>
          <div className="grid gap-1">
            <p className={groupLabel}>One row per bill</p>
            {choice("All bills")}
            {choice("Downpayment only", { view: "downpayment" })}
            {choice("Aging", { view: "aging" })}
          </div>
          <div className="grid gap-1 border-t border-border/60 pt-3">
            <p className={groupLabel}>One row per line</p>
            {billLineKinds.map((kind) => (
              <span key={kind} className="contents">
                {choice(`${billLineKindLabels[kind]} only`, { kind })}
              </span>
            ))}
          </div>
        </div>
      </Modal>
    </>
  );
}
