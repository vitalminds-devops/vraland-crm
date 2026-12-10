"use client";

import { Pencil, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Textarea } from "@/components/ui/textarea";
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

/** Unit, price, fee, VAT and remove, once the form is wide enough for one row per unit. */
const lineGrid =
  "@min-[32rem]:grid-cols-3 @min-[44rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem_2.25rem]";
const fieldLabel = "text-sm font-medium @min-[44rem]:sr-only";

const emptyLine: BillLine = { unitLabel: "", unitPrice: "", miscellaneousFee: "", vatRate: "0" };

/** One line per unit; a lead buying two units is billed for both here. */
type BillInitial = {
  lines: BillLine[];
  reservationDiscount: string;
  notes: string;
  applicantDetails?: BillApplicant;
  applicantAsOf?: string;
  /** House improvement lines the bill's units now have but the bill doesn't, to add on request. */
  houseImprovementToAdd?: BillLine[];
  quotedReservation?: boolean;
  quotedMonthly?: boolean;
};

/** Opens the bill form in a dialog, for a bill that already exists. */
export function EditBillButton({
  dealId,
  initial,
  priceLocked = false,
}: {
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
            onSaved={() => setOpen(false)}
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
  priceLocked = false,
}: {
  dealId: string;
  initial: BillInitial;
  onSaved?: () => void;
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
  const total =
    lineTotals(lines, reservationDiscount).reduce((sum, line) => sum + line.total, 0) / 100;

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
              reservationFee: line.reservationFee ?? "",
              monthlyAmortization: line.monthlyAmortization ?? "",
            })),
            reservationDiscount: reservationDiscount || 0,
            notes,
            applicantDetails: applicant,
          });
          if (!result.success) {
            setError(result.error.message);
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
      <div>
        <h3 className="font-semibold">Bill items</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Enter the price and miscellaneous fee for each unit in pesos. Leave the fee blank if there
          is none.
        </p>
      </div>
      <div className="overflow-hidden rounded-lg border border-border/60">
        {/* Wide forms label the columns once; narrow ones label each field. */}
        <div
          aria-hidden="true"
          className={`${lineGrid} hidden gap-3 border-b border-border/60 bg-muted/40 px-3 py-2 text-[12px] font-medium text-muted-foreground @min-[44rem]:grid`}
        >
          <span>Unit</span>
          <span>Unit price (₱)</span>
          <span>Miscellaneous fee (₱)</span>
          <span>VAT (%)</span>
        </div>
        <div className="divide-y divide-border/40">
          {lines.map((line, index) => {
            const vat = lineVat(Number(line.unitPrice) || 0, line.vatRate);
            return (
              <fieldset
                key={index}
                aria-label={`Unit ${index + 1}`}
                className={`${lineGrid} grid gap-3 p-3 @min-[44rem]:items-start`}
              >
                <div className="flex items-center gap-2 @min-[32rem]:col-span-3 @min-[44rem]:col-span-1">
                  <label className="grid min-w-0 flex-1 gap-1.5">
                    <span className={fieldLabel}>
                      {lines.length > 1 ? `Unit ${index + 1}` : "Unit"}
                    </span>
                    <Input
                      required
                      maxLength={220}
                      value={line.unitLabel}
                      onChange={(event) => setLine(index, "unitLabel", event.target.value)}
                      placeholder="e.g. Unit 205 · Tower 1 · Fairfield Heights"
                    />
                    {line.unitType && (
                      <span className="text-[12.5px] text-muted-foreground">{line.unitType}</span>
                    )}
                  </label>
                  {removable && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove unit ${index + 1}`}
                      className="shrink-0 self-end @min-[44rem]:hidden"
                      onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </div>
                <label className="grid min-w-0 gap-1.5">
                  <span className={fieldLabel}>Unit price (₱)</span>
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
                <label className="grid min-w-0 gap-1.5">
                  <span className={fieldLabel}>Miscellaneous fee (₱)</span>
                  <MoneyInput
                    value={line.miscellaneousFee}
                    onValueChange={(value) => setLine(index, "miscellaneousFee", value)}
                    placeholder="e.g. 161,000"
                  />
                </label>
                <label className="grid min-w-0 gap-1.5">
                  <span className={fieldLabel}>VAT (%)</span>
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
                {removable && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove unit ${index + 1}`}
                    className="hidden @min-[44rem]:mt-0.5 @min-[44rem]:inline-flex"
                    onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                  >
                    <X className="size-4" />
                  </Button>
                )}
                {/* This unit's own terms, under its price; blank takes its share of the quote. */}
                <label className="grid min-w-0 gap-1.5 @min-[44rem]:col-start-2">
                  <span className="text-[12.5px] text-muted-foreground">Reservation (₱)</span>
                  <MoneyInput
                    value={line.reservationFee ?? ""}
                    onValueChange={(value) => setLine(index, "reservationFee", value)}
                    placeholder={initial.quotedReservation ? "Auto" : "0"}
                  />
                </label>
                <label className="grid min-w-0 gap-1.5">
                  <span className="text-[12.5px] text-muted-foreground">Monthly (₱)</span>
                  <MoneyInput
                    value={line.monthlyAmortization ?? ""}
                    onValueChange={(value) => setLine(index, "monthlyAmortization", value)}
                    placeholder={initial.quotedMonthly ? "Auto" : "0"}
                  />
                </label>
              </fieldset>
            );
          })}
        </div>
      </div>
      {priceLocked ? (
        <p className="text-xs text-muted-foreground">Won deal: price and discount are locked.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setLines((current) => [...current, emptyLine])}
          >
            <Plus className="size-4" /> Add unit
          </Button>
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
      <div className="flex justify-end">
        <Button type="submit" disabled={pending} className="w-full @min-[32rem]:w-auto">
          {pending ? "Saving…" : "Save bill"}
        </Button>
      </div>
    </form>
  );
}
