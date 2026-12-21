"use client";

import { Banknote, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, buttonVariants, type ButtonProps } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { MoneyInput } from "@/components/ui/money-input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { notify, notifyLoading } from "@/components/ui/toast";
import { manilaToday } from "@/lib/utils/manila-time";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import { recordPayment, removePayment } from "../actions/billing.actions";
import {
  paymentClassificationLabels,
  paymentClassifications,
  paymentMethodLabels,
  slipMethods,
} from "../schemas/billing.schema";
import { peso } from "../lib/format";
import { refilledAmount } from "../lib/payment-suggestions";
import { PaymentMethodSelect } from "./payment-method-select";

const field = "grid gap-1.5";
const fieldLabel = "text-sm font-medium";

/** Records a payment against one bill, or lets the admin pick the bill when `bills` is given. */
export function RecordPaymentButton({
  billId,
  balance,
  bills,
  pick = "Bill",
  size,
  variant,
  suggested,
}: {
  billId?: string;
  balance?: string;
  /** What the payment can be for: a bill, or one unit or parking slot on it (`billItemId`). */
  bills?: {
    id: string;
    billId: string;
    billItemId?: string;
    /** Options sharing a group are listed under it (a unit and its House improvement). */
    group?: string;
    label: string;
    balance: string;
    suggested?: Partial<Record<string, string | null>>;
  }[];
  /** The picker's label: "Bill", or "Unit" when the options are one bill's units. */
  pick?: string;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  /** Amounts to fill in when a payment type is picked: reservation still due, a month, the balance. */
  suggested?: Partial<Record<string, string | null>>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState(billId ?? "");
  const [method, setMethod] = useState("");
  // Controlled so picking a payment type or a bill can fill it in.
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState("");
  // The amount last filled in for the agent, so a new pick may replace it but not a typed one.
  const [lastSuggested, setLastSuggested] = useState<string | null>(null);
  const selectedBalance = billId ? balance : bills?.find((b) => b.id === selected)?.balance;
  // What this payment is usually for: the reservation fee still due, a month of amortization, or
  // the remaining balance.
  const suggestionFor = (nextKind: string, nextBill: string) => {
    const bill = billId ? { balance, suggested } : bills?.find((b) => b.id === nextBill);
    return (
      bill?.suggested?.[nextKind] ??
      (nextKind === "full_payment" && bill?.balance ? Number(bill.balance).toFixed(2) : null)
    );
  };
  const refill = (nextKind: string, nextBill: string) => {
    const next = refilledAmount(amount, lastSuggested, suggestionFor(nextKind, nextBill));
    setAmount(next.amount);
    setLastSuggested(next.suggested);
  };

  return (
    <>
      <Button
        type="button"
        size={size}
        // The icon size sits in table rows, where a filled button would outweigh Open.
        variant={variant ?? (size === "icon" ? "secondary" : undefined)}
        title={size === "icon" ? "Record payment" : undefined}
        className="gap-2 whitespace-nowrap"
        onClick={() => {
          setError(undefined);
          setSelected(billId ?? (bills?.length === 1 ? bills[0].id : ""));
          setMethod("");
          setAmount("");
          setKind("");
          setLastSuggested(null);
          setOpen(true);
        }}
      >
        {size === "icon" ? (
          <Banknote aria-hidden="true" className="size-4" />
        ) : (
          <Plus aria-hidden="true" className="size-4" />
        )}
        <span className={size === "icon" ? "sr-only" : undefined}>Record payment</span>
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Record payment"
        className="max-w-3xl"
        description={selectedBalance ? `Balance: ${peso(selectedBalance)}` : undefined}
      >
        <form
          className="mt-5 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setError(undefined);
            start(async () => {
              const toastId = notifyLoading("Saving payment…", "record-payment");
              try {
                const file = form.get("transactionSlip");
                const slip = file instanceof File && file.name ? file : undefined;
                if (slipMethods.includes(method) && !slip) {
                  setError("Upload a transaction slip before recording the payment.");
                  notify("Transaction slip required", "error", {
                    id: toastId,
                    description: `Upload a transaction slip for this ${paymentMethodLabels[method as keyof typeof paymentMethodLabels]} payment.`,
                  });
                  return;
                }
                if (slip) {
                  const fileError = await documentFileError(slip, requirementFileTypes);
                  if (fileError) {
                    setError(fileError);
                    notify("Transaction slip not accepted", "error", {
                      id: toastId,
                      description: fileError,
                    });
                    return;
                  }
                }
                const option = bills?.find((b) => b.id === selected);
                const result = await recordPayment(
                  {
                    billId: option?.billId ?? selected,
                    billItemId: option?.billItemId,
                    amount: form.get("amount"),
                    paidOn: form.get("paidOn"),
                    method: form.get("method"),
                    classification: form.get("classification"),
                    referenceNo: form.get("referenceNo"),
                    bank: form.get("bank") ?? "",
                    branch: form.get("branch") ?? "",
                    notes: form.get("notes"),
                  },
                  slip,
                );
                if (!result.success) {
                  setError(result.error.message);
                  notify("Payment was not saved", "error", {
                    id: toastId,
                    description: result.error.message,
                  });
                  return;
                }
                setOpen(false);
                notify(result.data.message || "Payment recorded.", "success", toastId);
                router.refresh();
              } catch {
                setError(
                  "Payment confirmation was not received. Check this bill's payments before submitting again.",
                );
                notify("Couldn't confirm payment", "error", {
                  id: toastId,
                  description:
                    "Check this bill's payments before submitting again. Your entries are still here.",
                });
              }
            });
          }}
        >
          {bills && (
            <label className={field}>
              <span className={fieldLabel}>{pick}</span>
              <NativeSelect
                required
                value={selected}
                onChange={(event) => {
                  setSelected(event.target.value);
                  refill(kind, event.target.value);
                }}
              >
                <NativeSelectOption value="" disabled>
                  {bills.length ? `Select a ${pick.toLowerCase()}` : "Nothing has a balance"}
                </NativeSelectOption>
                {bills.some((bill) => bill.group)
                  ? [...new Set(bills.map((bill) => bill.group ?? ""))].map((group) => (
                      <optgroup key={group} label={group}>
                        {bills
                          .filter((bill) => (bill.group ?? "") === group)
                          .map((bill) => (
                            <NativeSelectOption key={bill.id} value={bill.id}>
                              {bill.label}
                            </NativeSelectOption>
                          ))}
                      </optgroup>
                    ))
                  : bills.map((bill) => (
                      <NativeSelectOption key={bill.id} value={bill.id}>
                        {bill.label}
                      </NativeSelectOption>
                    ))}
              </NativeSelect>
            </label>
          )}
          <fieldset className={field}>
            <legend className={fieldLabel}>Payment for</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {paymentClassifications.map((value) => (
                <label
                  key={value}
                  className="flex h-10 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-2 text-[13px] font-medium transition-colors hover:border-foreground/25 has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/25"
                >
                  <input
                    type="radio"
                    name="classification"
                    value={value}
                    required
                    checked={kind === value}
                    onChange={() => {
                      setKind(value);
                      refill(value, selected);
                    }}
                    className="sr-only"
                  />
                  {paymentClassificationLabels[value]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={fieldLabel}>Amount (₱)</span>
              <MoneyInput
                name="amount"
                value={amount}
                onValueChange={setAmount}
                required
                autoFocus
                placeholder="e.g. 25,000"
              />
            </label>
            <label className={field}>
              <span className={fieldLabel}>Date paid</span>
              <DatePicker name="paidOn" required defaultValue={manilaToday()} max={manilaToday()} />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={field}>
              <span className={fieldLabel}>Method</span>
              <PaymentMethodSelect
                name="method"
                required
                value={method}
                onValueChange={setMethod}
                label="Method"
                placeholder="Select method"
                disabled={pending}
              />
            </label>
            <label className={field}>
              <span className={fieldLabel}>Invoice no.</span>
              <Input name="referenceNo" maxLength={120} placeholder="e.g. INV-0001" />
            </label>
          </div>
          {/* Printed on the payment's AR, which shows them for a bank transfer or check. */}
          {(method === "bank_transfer" || method === "check") && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={field}>
                <span className={fieldLabel}>Bank</span>
                <Input name="bank" maxLength={120} placeholder="e.g. BDO" />
              </label>
              <label className={field}>
                <span className={fieldLabel}>Branch</span>
                <Input name="branch" maxLength={120} placeholder="e.g. Calapan" />
              </label>
            </div>
          )}
          {slipMethods.includes(method) && (
            <label className={field}>
              <span className={fieldLabel}>
                Upload transaction slip
                <span aria-hidden="true" className="ml-0.5 text-destructive">
                  *
                </span>
              </span>
              <Input
                name="transactionSlip"
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png"
                onInvalid={() =>
                  notify("Transaction slip required", "error", {
                    id: "record-payment",
                    description: "Choose a PDF, JPG or PNG file up to 15 MB.",
                  })
                }
                disabled={pending}
                onChange={() => setError(undefined)}
              />
              <span className="text-xs text-muted-foreground">PDF, JPG or PNG · maximum 15 MB</span>
            </label>
          )}
          <label className={field}>
            <span className={fieldLabel}>Notes</span>
            <Textarea name="notes" rows={2} maxLength={2000} placeholder="Optional" />
          </label>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose className={buttonVariants({ variant: "secondary" })}>Cancel</DialogClose>
            <Button type="submit" disabled={pending || !selected}>
              {pending ? "Saving…" : "Record payment"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function RemovePaymentButton({ paymentId, amount }: { paymentId: string; amount: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${peso(amount)} payment`}
        title="Remove payment"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
        className="size-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 aria-hidden="true" className="size-3.5" />
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Remove this payment?"
        description={`${peso(amount)} is taken off the bill.`}
      >
        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose className={buttonVariants({ variant: "secondary" })}>Cancel</DialogClose>
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await removePayment({ id: paymentId });
                if (!result.success) {
                  setError(result.error.message);
                  notify("Payment was not removed", "error", { description: result.error.message });
                  return;
                }
                setOpen(false);
                notify("Payment removed.", "success");
                router.refresh();
              })
            }
          >
            {pending ? "Removing…" : "Remove payment"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
