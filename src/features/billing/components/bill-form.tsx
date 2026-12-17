"use client";

import { Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils/cn";
import { notify } from "@/components/ui/toast";
import { groupDigits } from "@/lib/utils/group-digits";
import { manilaDate } from "@/lib/utils/manila-time";
import { saveBill } from "../actions/billing.actions";
import { peso } from "../lib/format";
import { defaultVatRate, lineVat } from "../lib/vat";
import { lineTotals } from "../lib/bill-lines";
import { Modal } from "@/components/ui/modal";
import type { BillLine } from "../queries/billing.queries";
import { billApplicantSchema, type BillApplicant } from "../schemas/bill-applicant.schema";
import { applicantAge, applicantFields } from "../lib/bill-applicant";

const fieldClass = "grid min-w-0 content-start gap-1.5";
const labelClass = "text-[12.5px] text-muted-foreground";
/** Each kind of line keeps one colour, so a long bill scans at a glance. */
const kindTone = {
  Unit: "bg-primary/10 text-primary",
  Parking: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  "House improvement": "bg-amber-500/10 text-amber-700 dark:text-amber-300",
} as const;

const emptyLine: BillLine = { unitLabel: "", unitPrice: "", miscellaneousFee: "", vatRate: "0" };

/** Change unit (Add unit on a bill with none) picks the opportunity's units or slots, which re-bills it. */
type AddUnit = { addUnit?: ReactNode };

/** One line per unit; a lead buying two units is billed for both here. */
type BillInitial = {
  lines: BillLine[];
  reservationDiscount: string;
  notes: string;
  applicantDetails?: BillApplicant;
  applicantAsOf?: string;
  /** House improvement lines the bill's units now have but the bill doesn't, to add on request. */
  houseImprovementToAdd?: BillLine[];
};

/** Opens the bill form in a dialog, for a bill that already exists. */
export function EditBillButton({
  dealId,
  initial,
  priceLocked = false,
  addUnit,
}: AddUnit & {
  dealId: string;
  initial: BillInitial;
  /** A won deal's price is fixed: its commissions were split from it. */
  priceLocked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1.5"
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden="true" className="size-3.5" /> Edit bill
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Edit bill"
        className="max-h-[calc(100dvh-2rem)] max-w-4xl overflow-y-auto"
      >
        <div className="mt-4">
          <BillForm
            dealId={dealId}
            initial={initial}
            priceLocked={priceLocked}
            addUnit={addUnit}
            onSaved={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        </div>
      </Modal>
    </>
  );
}

export function BillForm({
  dealId,
  initial,
  onSaved,
  onCancel,
  priceLocked = false,
  addUnit,
}: AddUnit & {
  dealId: string;
  initial: BillInitial;
  onSaved?: () => void;
  /** Shown as Cancel beside Save, pinned to the dialog's bottom (Edit bill). */
  onCancel?: () => void;
  priceLocked?: boolean;
}) {
  const router = useRouter();
  const [lines, setLines] = useState(
    initial.lines.length
      ? initial.lines.map((line) => ({ ...line, vatRate: String(Number(line.vatRate ?? 0)) }))
      : [emptyLine],
  );
  const [reservationDiscount, setReservationDiscount] = useState(initial.reservationDiscount);
  const [notes, setNotes] = useState(initial.notes);
  const [applicant, setApplicant] = useState(
    () => initial.applicantDetails ?? billApplicantSchema.parse({}),
  );
  const asOf = initial.applicantAsOf ?? manilaDate();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const setLine = (index: number, key: keyof BillLine, value: string) =>
    setLines((current) =>
      current.map((line, i) => (i === index ? { ...line, [key]: value } : line)),
    );
  const removable = lines.length > 1 && !priceLocked;
  // Offered until added: a unit whose House improvement line is already in the form drops out.
  const improvementsToAdd = (initial.houseImprovementToAdd ?? []).filter(
    (extra) => !lines.some((line) => line.houseImprovement && line.unitId === extra.unitId),
  );
  const totals = lineTotals(lines, reservationDiscount);
  const total = totals.reduce((sum, line) => sum + line.total, 0) / 100;

  return (
    <form
      className="@container grid min-w-0 gap-4"
      onInvalidCapture={(event) => {
        const details = (event.target as HTMLElement).closest("details");
        if (details) details.open = true;
      }}
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        start(async () => {
          const result = await saveBill({
            dealId,
            items: lines.map((line) => ({
              ...line,
              miscellaneousFee: line.miscellaneousFee || 0,
              vatRate: line.vatRate || 0,
              // A cleared Reservation or Monthly is 0, as it shows; never a share of the quote.
              reservationFee: line.reservationFee || "0",
              monthlyAmortization: line.monthlyAmortization || "0",
            })),
            reservationDiscount: reservationDiscount || 0,
            notes,
            applicantDetails: applicant,
          });
          if (!result.success) {
            setError(result.error.message);
            notify("Bill was not saved", "error", { description: result.error.message });
            return;
          }
          notify("Bill saved.", "success");
          // An AR the payment rules refused stays in Waiting ARs; say why.
          if (result.data.receiptsWaiting) notify(result.data.receiptsWaiting, "warning");
          onSaved?.();
          router.refresh();
        });
      }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">Bill items</h3>
        <span className="text-[12.5px] text-muted-foreground">
          {lines.length} {lines.length === 1 ? "line" : "lines"}
        </span>
      </div>
      <div className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/60">
        {lines.map((line, index) => {
          const vat = lineVat(Number(line.unitPrice) || 0, line.vatRate);
          const kind = line.houseImprovement
            ? "House improvement"
            : line.parking
              ? "Parking"
              : "Unit";
          return (
            <fieldset key={index} aria-label={`Line ${index + 1}`} className="grid gap-3 p-4">
              {/* What the line is, in full, with its total. */}
              <div className="flex items-start gap-2">
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className={cn("rounded-full px-2 py-0.5 font-medium", kindTone[kind])}>
                      {kind}
                    </span>
                    {line.unitType && (
                      <span className="text-muted-foreground">{line.unitType}</span>
                    )}
                    <span className="ml-auto font-medium tabular-nums">
                      {peso((totals[index]?.total ?? 0) / 100)}
                    </span>
                  </div>
                  <Input
                    required
                    aria-label={`Line ${index + 1} description`}
                    maxLength={220}
                    value={line.unitLabel}
                    onChange={(event) => setLine(index, "unitLabel", event.target.value)}
                    placeholder="e.g. Unit 205 · Tower 1 · Fairfield Heights"
                  />
                </div>
                {removable && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove line ${index + 1}`}
                    className="mt-6 shrink-0"
                    onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                  >
                    <X className="size-4" />
                  </Button>
                )}
              </div>
              {/* Price on the left, payment terms on the right; stacked on phones. */}
              <div className="grid gap-3 @min-[44rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @min-[44rem]:gap-0">
                <div className="grid grid-cols-2 gap-3 @min-[30rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem] @min-[44rem]:pr-4">
                  <label className={fieldClass}>
                    <span className={labelClass}>Price (₱)</span>
                    <MoneyInput
                      required
                      disabled={priceLocked}
                      value={line.unitPrice}
                      onValueChange={(value) =>
                        setLines((current) =>
                          current.map((each, i) =>
                            i === index
                              ? {
                                  ...each,
                                  unitPrice: value,
                                  // VAT follows the price's default until someone sets another rate.
                                  vatRate:
                                    Number(each.vatRate ?? 0) === Number(defaultVatRate(each))
                                      ? defaultVatRate({ ...each, unitPrice: value })
                                      : each.vatRate,
                                }
                              : each,
                          ),
                        )
                      }
                      placeholder="e.g. 2,300,000"
                    />
                  </label>
                  <label className={fieldClass}>
                    <span className={labelClass}>Miscellaneous fee (₱)</span>
                    <MoneyInput
                      value={line.miscellaneousFee}
                      onValueChange={(value) => setLine(index, "miscellaneousFee", value)}
                      placeholder="0"
                    />
                  </label>
                  <label className={fieldClass}>
                    <span className={labelClass}>VAT (%)</span>
                    <MoneyInput
                      maxLength={6}
                      value={line.vatRate ?? "0"}
                      onValueChange={(value) => setLine(index, "vatRate", value)}
                      placeholder="0"
                      className="tabular-nums"
                    />
                    {vat > 0 && (
                      <span className="text-[12px] text-muted-foreground tabular-nums">
                        {peso(vat)}
                      </span>
                    )}
                  </label>
                </div>
                {/* This line's own terms; left empty, they are 0. */}
                <div className="grid grid-cols-2 gap-3 border-border/60 @min-[44rem]:border-l @min-[44rem]:pl-4">
                  <label className={fieldClass}>
                    <span className={labelClass}>Reservation (₱)</span>
                    <MoneyInput
                      value={line.reservationFee ?? ""}
                      onValueChange={(value) => setLine(index, "reservationFee", value)}
                      placeholder="0"
                    />
                  </label>
                  <label className={fieldClass}>
                    <span className={labelClass}>Monthly (₱)</span>
                    <MoneyInput
                      value={line.monthlyAmortization ?? ""}
                      onValueChange={(value) => setLine(index, "monthlyAmortization", value)}
                      placeholder="0"
                    />
                  </label>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>
      {priceLocked ? (
        <p className="text-xs text-muted-foreground">Won deal: price and discount are locked.</p>
      ) : (
        (addUnit || improvementsToAdd.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {addUnit}
            {improvementsToAdd.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setLines((current) => [...current, ...improvementsToAdd])}
              >
                <Plus className="size-4" /> Add house improvement ({improvementsToAdd.length})
              </Button>
            )}
          </div>
        )
      )}
      <label className="grid gap-1.5">
        <span className="text-sm font-medium">Reservation discount (₱)</span>
        <MoneyInput
          disabled={priceLocked}
          value={reservationDiscount}
          onValueChange={setReservationDiscount}
          placeholder="0"
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/60 px-3 py-3 text-sm">
        <span className="font-medium">Bill total</span>
        <output aria-label="Bill total" aria-live="polite" className="font-semibold tabular-nums">
          {peso(total)}
        </output>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        Unit prices − reservation discount + VAT + miscellaneous fees.
      </p>
      <details className="border-t pt-4" aria-label="Bill applicant details">
        <summary className="cursor-pointer rounded-sm text-sm marker:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <span className="font-semibold">Review applicant details</span>
          <span className="mt-1 block leading-relaxed text-muted-foreground">
            Prefilled from the contact. Expand to review or update the details for this bill.
          </span>
        </summary>
        <fieldset className="mt-4 min-w-0 rounded-xl border p-4 @min-[32rem]:p-5">
          <legend className="px-2 text-sm font-semibold">Applicant information</legend>
          <div className="grid gap-5 @min-[32rem]:grid-cols-2 @min-[48rem]:grid-cols-3">
            {applicantFields.map((field) => (
              <label
                key={field.key}
                className={`flex min-w-0 flex-col gap-2 text-sm ${field.wide ? "col-span-full" : ""}`}
              >
                <span className="flex-1 font-medium leading-5">{field.label}</span>
                {field.wide ? (
                  <Textarea
                    rows={2}
                    maxLength={1000}
                    value={applicant[field.key]}
                    onChange={(event) =>
                      setApplicant({ ...applicant, [field.key]: event.target.value })
                    }
                  />
                ) : (
                  <Input
                    type={field.type ?? "text"}
                    maxLength={255}
                    inputMode={field.grouped ? "numeric" : undefined}
                    value={field.grouped ? groupDigits(applicant[field.key]) : applicant[field.key]}
                    onChange={(event) =>
                      setApplicant({
                        ...applicant,
                        [field.key]: field.grouped
                          ? groupDigits(event.target.value)
                          : event.target.value,
                      })
                    }
                  />
                )}
              </label>
            ))}
            <label className="flex min-w-0 flex-col gap-2 text-sm">
              <span className="flex-1 font-medium leading-5">Age</span>
              <Input
                readOnly
                className="bg-muted/50 text-muted-foreground shadow-none tabular-nums"
                value={applicantAge(applicant.birthDate, asOf)}
                placeholder="Calculated from birth date"
              />
            </label>
          </div>
        </fieldset>
      </details>
      <label className="grid gap-1.5">
        <span className="text-sm font-medium">Notes</span>
        <Textarea
          rows={2}
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Optional"
        />
      </label>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {/* In Edit bill, Cancel and Save stay pinned to the dialog's bottom edge while it scrolls. */}
      <div
        className={cn(
          "flex justify-end gap-2",
          onCancel &&
            "sticky bottom-0 z-10 -mx-5 -mb-5 border-t border-border/60 bg-card/95 px-5 py-3 backdrop-blur",
        )}
      >
        {onCancel && (
          <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={pending}
          className={cn(!onCancel && "w-full @min-[32rem]:w-auto")}
        >
          {pending ? "Saving…" : "Save bill"}
        </Button>
      </div>
    </form>
  );
}
