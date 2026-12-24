"use client";

import { ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import { ToolbarSearch } from "@/components/ui/toolbar-helpers";
import { notify } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import type { RecalculationPreview } from "@/features/reports/queries/commission-recalculation.queries";

import { recalculateCommissions } from "../actions/deal-commission.actions";

type Sale = RecalculationPreview["sales"][number];

const peso = (value: number) =>
  value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (value: number) =>
  Math.abs(value) < 0.005 ? "—" : `${value > 0 ? "+" : "−"}${peso(Math.abs(value))}`;
const columns = "sm:grid-cols-[1.25rem_minmax(0,1fr)_6rem_8rem_8rem_8rem_1rem]";

/**
 * The sales found for Recalculate: tick the ones to redo (those that would change start ticked),
 * open one to see who gets what now and after, then confirm with a reason.
 */
export function RecalculationPicker({
  sales,
  from,
  to,
}: {
  sales: readonly Sale[];
  from: string;
  to: string;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState(
    () => new Set(sales.filter((sale) => sale.changed).map((sale) => sale.dealId)),
  );
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  // Search by code, title or anyone with a share, now or after.
  const term = query.trim().toLowerCase();
  const shown = term
    ? sales.filter((sale) =>
        [sale.dealCode, sale.title, ...sale.now.map((s) => s.name), ...sale.next.map((s) => s.name)]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : sales;
  const [pending, start] = useTransition();
  const chosen = sales.filter((sale) => picked.has(sale.dealId));
  const change = chosen.reduce((sum, sale) => sum + sale.nextTotal - sale.nowTotal, 0);
  const pick = (ids: string[]) => setPicked(new Set(ids));
  const count = (n: number) => `${n} ${n === 1 ? "sale" : "sales"}`;

  if (!sales.length)
    return (
      <p className="rounded-xl border border-border/60 bg-card px-4 py-6 text-center text-[13px] text-muted-foreground">
        No sales won in these dates.
      </p>
    );

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3 sm:px-5">
          <h2 className="flex items-baseline gap-2 text-[14px] font-semibold">
            Sales
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              {count(sales.length)} · {sales.filter((sale) => sale.changed).length} would change
            </span>
          </h2>
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => pick(shown.map((s) => s.dealId))}
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => pick(shown.filter((s) => s.changed).map((s) => s.dealId))}
            >
              Select changed
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => pick([])}>
              Clear
            </Button>
          </div>
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "hidden gap-4 border-b border-border/60 px-5 py-2.5 text-right text-xs text-muted-foreground sm:grid",
            columns,
          )}
        >
          <span />
          <span className="text-left">Opportunity</span>
          <span className="text-left">Won</span>
          <span>Now ₱</span>
          <span>New ₱</span>
          <span>Change ₱</span>
          <span />
        </div>
        <div className="border-b border-border/60 px-4 py-3 sm:px-5">
          <ToolbarSearch
            value={query}
            onValueChange={setQuery}
            placeholder="Search sales or people"
            aria-label="Search sales or people"
          />
        </div>
        <ul className="divide-y divide-border/40">
          {term && !shown.length && (
            <li className="px-4 py-6 text-center text-[13px] text-muted-foreground">
              No sales match.
            </li>
          )}
          {shown.map((sale) => (
            <SaleRow
              key={sale.dealId}
              sale={sale}
              checked={picked.has(sale.dealId)}
              onCheck={(checked) =>
                setPicked((current) => {
                  const next = new Set(current);
                  if (checked) next.add(sale.dealId);
                  else next.delete(sale.dealId);
                  return next;
                })
              }
            />
          ))}
        </ul>
      </section>

      <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/95 px-4 py-3 shadow-[0_-4px_16px_#0000000a] backdrop-blur max-sm:bottom-[calc(3.5rem+env(safe-area-inset-bottom))]">
        <p className="text-[13px] tabular-nums">
          <span className="font-semibold">{count(chosen.length)}</span> selected
          <span className="text-muted-foreground"> · {signed(change)}</span>
        </p>
        <Button type="button" disabled={!chosen.length} onClick={() => setConfirming(true)}>
          Recalculate {count(chosen.length)}
        </Button>
      </div>

      <Modal
        open={confirming}
        onOpenChange={setConfirming}
        title={`Recalculate ${count(chosen.length)}`}
        description={`Change: ${signed(change)}`}
      >
        <form
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await recalculateCommissions({
                from,
                to,
                dealIds: chosen.map((sale) => sale.dealId),
                reason,
              });
              notify(
                result.success ? result.data.message : result.error.message,
                result.success ? "success" : "error",
              );
              setConfirming(false);
              setReason("");
              // Done sales now show no change; clear them so a second click can't redo them.
              if (result.success) setPicked(new Set());
              router.refresh();
            });
          }}
        >
          <label className="grid gap-1.5 text-sm font-medium">
            Reason
            <Textarea
              required
              minLength={3}
              maxLength={300}
              rows={3}
              placeholder="Corrected License Broker rate to 3%"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || reason.trim().length < 3}>
              {pending ? "Recalculating…" : "Recalculate"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function SaleRow({
  sale,
  checked,
  onCheck,
}: {
  sale: Sale;
  checked: boolean;
  onCheck: (checked: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const change = sale.nextTotal - sale.nowTotal;
  return (
    <li className={cn(!sale.changed && "text-muted-foreground")}>
      <div
        className={cn(
          "grid grid-cols-[1.25rem_minmax(0,1fr)_1rem] items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5",
          columns,
        )}
      >
        <Checkbox
          checked={checked}
          onCheckedChange={(value) => onCheck(value === true)}
          aria-label={`Recalculate ${sale.dealCode}`}
        />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="min-w-0 text-left"
        >
          <span className="block truncate text-[13px]">
            <span className={cn("font-medium", sale.changed && "text-foreground")}>
              {sale.dealCode}
            </span>{" "}
            <span className="text-muted-foreground">{sale.title}</span>
          </span>
          {sale.released > 0 && (
            <span className="text-xs text-amber-700 dark:text-amber-400">
              Released {peso(sale.released)}
            </span>
          )}
        </button>
        <dl className="col-start-2 flex flex-wrap gap-x-3 text-xs tabular-nums sm:contents sm:text-[13px]">
          <div className="sm:block">
            <dt className="sr-only">Won</dt>
            <dd>{sale.wonOn}</dd>
          </div>
          <Money label="Now" value={peso(sale.nowTotal)} />
          <Money label="New" value={peso(sale.nextTotal)} strong={sale.changed} />
          <Money
            label="Change"
            value={signed(change)}
            className={cn(
              change < -0.005 && "text-red-700 dark:text-red-400",
              change > 0.005 && "text-emerald-700 dark:text-emerald-400",
            )}
          />
        </dl>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={`${open ? "Hide" : "Show"} ${sale.dealCode} shares`}
          className="col-start-3 row-start-1 justify-self-end sm:col-start-7"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn(
              "size-4 text-muted-foreground transition-transform motion-reduce:transition-none",
              open && "rotate-90",
            )}
          />
        </button>
      </div>
      {open && (
        <div className="grid gap-4 border-t border-border/40 bg-muted/20 px-4 py-3 text-xs text-foreground sm:grid-cols-2 sm:px-5 sm:pl-[3.5rem]">
          <Shares title="Now" shares={sale.now} />
          <Shares title="After" shares={sale.next} />
        </div>
      )}
    </li>
  );
}

function Money({
  label,
  value,
  strong,
  className,
}: {
  label: string;
  value: string;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div className="flex gap-1 sm:block sm:text-right">
      <dt className="sm:sr-only">{label}</dt>
      <dd className={cn(strong && "font-semibold text-foreground", className)}>{value}</dd>
    </div>
  );
}

function Shares({ title, shares }: { title: string; shares: Sale["now"] }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 font-medium text-muted-foreground">{title}</p>
      {shares.length ? (
        <ul className="grid gap-1 tabular-nums">
          {shares.map((share) => (
            <li key={share.userId} className="flex flex-wrap justify-between gap-x-3">
              <span>
                {share.name} · {share.roleName} · {share.rate}% of {peso(share.base)}
                {share.incentive > 0 && ` + ${peso(share.incentive)} incentive`}
              </span>
              <span className="font-medium">{peso(share.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No commission.</p>
      )}
    </div>
  );
}
