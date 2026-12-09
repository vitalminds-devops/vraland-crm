"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button, ButtonLink } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  FormField,
  FormRow,
  FormSection,
  FormSelect,
  FormStyle,
  formActionsClass,
  formInputClass,
  formSelectClass,
  formShellClass,
  formTextareaClass,
} from "@/components/ui/form-kit";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput } from "@/components/ui/money-input";
import { notify } from "@/components/ui/toast";
import { PaymentMethodSelect } from "@/features/billing/components/payment-method-select";
import { slipMethods } from "@/features/billing/schemas/billing.schema";
import { bankOptions } from "@/features/contacts/lib/contact-options";
import { OpportunityParkingSelector } from "@/features/deals/components/opportunity-parking-selector";
import { PropertyFloorUnitSelector } from "@/features/properties";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import { manilaToday } from "@/lib/utils/manila-time";
import { fieldErrorsOf } from "@/lib/types/action-result.client";
import { generateReceipt, reservationFeeFor } from "../actions/receipt.actions";
import { receiptSchema, type ReceiptInput } from "../schemas/receipt.schema";

/** The AR prints the bank and branch only for a bank transfer. */
const bankMethods: readonly string[] = ["bank_transfer"];

/**
 * Generate AR for a picked contact, always for the reservation: first the units and parking
 * (filled from what the contact prefers), whose reservation fees fill in the amount, then the
 * payment. Saving records the AR and downloads it.
 */
export function ReceiptForm({
  contact,
  developments,
  initial,
  branches,
}: {
  contact: { id: string; name: string };
  developments: readonly { id: string; name: string }[];
  initial: {
    developmentId: string | null;
    propertyId: string | null;
    unitIds: string[];
    /** The reservation fee of the initial units, as the starting amount. */
    amount: string | null;
  };
  /** Branches entered on earlier ARs, suggested for the bank picked. */
  branches: readonly { bank: string; branch: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [propertyId, setPropertyId] = useState(initial.propertyId);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<ReceiptInput, unknown, z.output<typeof receiptSchema>>({
    resolver: zodResolver(receiptSchema),
    defaultValues: {
      contactId: contact.id,
      amount: initial.amount ?? "",
      method: "bank_transfer",
      classification: "reservation",
      referenceNo: "",
      bank: "",
      branch: "",
      notes: "",
      paidOn: manilaToday(),
      developmentId: initial.developmentId,
      propertyId: initial.propertyId,
      unitIds: initial.unitIds,
      parkingSlotIds: [],
    },
  });
  const [slip, setSlip] = useState<File | null>(null);
  const method = useWatch({ control, name: "method" });
  const bank = useWatch({ control, name: "bank" });
  const developmentId = useWatch({ control, name: "developmentId" });
  const unitIds = useWatch({ control, name: "unitIds" });
  const parkingSlotIds = useWatch({ control, name: "parkingSlotIds" });
  // Only the latest pick's fee fills the amount, however the lookups return.
  const feeRequest = useRef(0);
  const pick = (next: { unitIds?: string[]; parkingSlotIds?: string[] }) => {
    const units = next.unitIds ?? unitIds ?? [];
    const slots = next.parkingSlotIds ?? parkingSlotIds ?? [];
    if (next.unitIds) setValue("unitIds", units);
    if (next.parkingSlotIds) setValue("parkingSlotIds", slots);
    const request = ++feeRequest.current;
    reservationFeeFor({ unitIds: units, parkingSlotIds: slots })
      .then((fee) => {
        if (request === feeRequest.current) setValue("amount", fee ?? "");
      })
      .catch(() => undefined);
  };

  const submit = handleSubmit((value) =>
    startTransition(async () => {
      if (slipMethods.includes(value.method) && !slip) {
        notify("Upload a transaction slip before generating the AR.", "error");
        return;
      }
      if (slip) {
        const fileError = await documentFileError(slip, requirementFileTypes);
        if (fileError) {
          notify(fileError, "error");
          return;
        }
      }
      const result = await generateReceipt(value, slip ?? undefined);
      if (!result.success) {
        for (const [field, messages] of Object.entries(fieldErrorsOf(result)))
          setError(field as keyof ReceiptInput, { message: messages[0] });
        notify(result.error.message, "error");
        return;
      }
      // An attachment download, so moving on to the contact doesn't cancel it.
      const link = document.createElement("a");
      link.href = `/api/receipts/${result.data.id}`;
      link.click();
      notify("AR saved.", "success");
      // Back to the AR tab, where the buyer's row now shows View and Download.
      router.push("/paperwork?tab=ar");
    }),
  );

  return (
    <form onSubmit={submit} className={formShellClass}>
      <FormStyle />
      <FormSection id="units" number={1} title="Units and parking">
        <FormField label="Received from">
          <p className="flex h-10 items-center justify-between gap-3 text-sm">
            <span className="font-medium">{contact.name}</span>
            <ButtonLink href="/paperwork?tab=ar" variant="ghost" size="sm">
              Change
            </ButtonLink>
          </p>
        </FormField>
        <FormField label="Development" error={errors.developmentId?.message}>
          <FormSelect
            value={developmentId ?? ""}
            onChange={(event) => {
              setValue("developmentId", event.target.value || null);
              setValue("propertyId", null);
              setPropertyId(null);
              pick({ unitIds: [], parkingSlotIds: [] });
            }}
          >
            <option value="">No development</option>
            {developments.map((development) => (
              <option key={development.id} value={development.id}>
                {development.name}
              </option>
            ))}
          </FormSelect>
        </FormField>
        {developmentId && (
          <PropertyFloorUnitSelector
            key={developmentId}
            developmentId={developmentId}
            initialUnitIds={developmentId === initial.developmentId ? initial.unitIds : []}
            initialBuildingId={propertyId}
            unitIds={unitIds}
            onBuildingChange={(id) => {
              setPropertyId(id);
              setValue("propertyId", id);
              // Parking belongs to a tower; a new tower starts with none picked.
              if (id !== propertyId) pick({ parkingSlotIds: [] });
            }}
            onUnitsChange={(ids) => pick({ unitIds: ids })}
            selectClassName={formSelectClass}
            disabled={pending}
            floorExtras={(floorId) =>
              propertyId && (
                <OpportunityParkingSelector
                  key={propertyId}
                  developmentId={developmentId}
                  propertyId={propertyId}
                  floorId={floorId}
                  selectedIds={parkingSlotIds ?? []}
                  onChange={(ids) => pick({ parkingSlotIds: ids })}
                  disabled={pending}
                />
              )
            }
          />
        )}
      </FormSection>
      <FormSection id="payment" number={2} title="Payment">
        <FormRow>
          <FormField
            label="Amount (₱)"
            hint="Reservation fee of the picks"
            required
            error={errors.amount?.message}
          >
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <MoneyInput
                  value={field.value as string}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  className={formInputClass}
                />
              )}
            />
          </FormField>
          <FormField label="Date paid" required error={errors.paidOn?.message}>
            <Controller
              control={control}
              name="paidOn"
              render={({ field }) => (
                <DatePicker
                  value={field.value}
                  max={manilaToday()}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              )}
            />
          </FormField>
        </FormRow>
        <FormRow>
          <FormField label="Method" required error={errors.method?.message}>
            <PaymentMethodSelect
              name="method"
              required
              value={method}
              onValueChange={(next) => {
                setValue("method", next as ReceiptInput["method"]);
                if (!slipMethods.includes(next)) setSlip(null);
                if (!bankMethods.includes(next)) {
                  setValue("bank", "");
                  setValue("branch", "");
                }
              }}
              label="Method"
              placeholder="Select method"
              disabled={pending}
            />
          </FormField>
          <FormField label="Invoice no." error={errors.referenceNo?.message}>
            <Input
              {...register("referenceNo")}
              placeholder="e.g. INV-0001"
              className={formInputClass}
            />
          </FormField>
        </FormRow>
        {slipMethods.includes(method) && (
          <FormField
            label="Upload transaction slip"
            hint="PDF, JPG or PNG · maximum 15 MB"
            required
          >
            <Input
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={pending}
              onChange={(event) => setSlip(event.target.files?.[0] ?? null)}
              className={formInputClass}
            />
          </FormField>
        )}
        {bankMethods.includes(method) && (
          <FormRow>
            <FormField label="Bank" error={errors.bank?.message}>
              {/* The same bank list as Move to Opportunity; another bank can still be typed. */}
              <Input
                {...register("bank")}
                list="receipt-banks"
                placeholder="Select or type a bank"
                className={formInputClass}
              />
              <datalist id="receipt-banks">
                {bankOptions.map((bank) => (
                  <option key={bank} value={bank} />
                ))}
              </datalist>
            </FormField>
            <FormField label="Branch" error={errors.branch?.message}>
              <Input
                {...register("branch")}
                list="receipt-branches"
                placeholder="Select or type a branch"
                className={formInputClass}
              />
              <datalist id="receipt-branches">
                {branches
                  .filter((row) => row.bank === bank)
                  .map((row) => (
                    <option key={row.branch} value={row.branch} />
                  ))}
              </datalist>
            </FormField>
          </FormRow>
        )}
        <FormField label="Notes" error={errors.notes?.message}>
          <Textarea
            {...register("notes")}
            rows={2}
            maxLength={2000}
            placeholder="Optional"
            className={formTextareaClass}
          />
        </FormField>
      </FormSection>
      <div className={formActionsClass}>
        <p className="text-[12.5px] text-muted-foreground">Saved to the contact&apos;s lead.</p>
        <div className="flex gap-2">
          <ButtonLink href="/paperwork?tab=ar" variant="secondary">
            Cancel
          </ButtonLink>
          <Button type="submit" disabled={pending}>
            {pending ? "Generating…" : "Generate AR"}
          </Button>
        </div>
      </div>
    </form>
  );
}
