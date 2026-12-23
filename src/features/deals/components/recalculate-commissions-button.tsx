"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Modal } from "@/components/ui/modal";
import { notify } from "@/components/ui/toast";

import { recalculateCommissions } from "../actions/deal-commission.actions";

/** Redoes every won sale's commission between two win dates by today's rules, after a confirm. */
export function RecalculateCommissionsButton({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState({ from, to });
  const [pending, start] = useTransition();

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1.5 print:hidden"
        onClick={() => {
          setRange({ from, to });
          setOpen(true);
        }}
      >
        <RefreshCw aria-hidden="true" className="size-3.5" />
        Recalculate all
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Recalculate commissions"
        description="Uses today's commission rules."
      >
        <form
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await recalculateCommissions(range);
              notify(
                result.success ? result.data.message : result.error.message,
                result.success ? "success" : "error",
              );
              if (result.success) setOpen(false);
              router.refresh();
            });
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">
              Won from
              <DatePicker
                required
                value={range.from}
                onChange={(event) => setRange({ ...range, from: event.target.value })}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Won to
              <DatePicker
                required
                value={range.to}
                onChange={(event) => setRange({ ...range, to: event.target.value })}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !range.from || !range.to}>
              {pending ? "Recalculating…" : "Recalculate"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
