"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { notify } from "@/components/ui/toast";
import { assignPayment } from "../actions/payment-assignment.actions";

/** Puts a payment from before units were billed apart on the unit or parking slot it paid for. */
export function AssignPaymentSelect({
  paymentId,
  lines,
}: {
  paymentId: string;
  lines: readonly { id: string; label: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <NativeSelect
      aria-label="Assign to unit"
      value=""
      disabled={pending}
      wrapperClassName="mt-1.5 max-w-56"
      className="h-8 text-[12.5px]"
      onChange={(event) => {
        const billItemId = event.target.value;
        start(async () => {
          const result = await assignPayment({ paymentId, billItemId });
          if (!result.success) return void notify(result.error.message, "error");
          notify("Payment assigned.", "success");
          router.refresh();
        });
      }}
    >
      <NativeSelectOption value="" disabled>
        {pending ? "Assigning…" : "Assign to unit"}
      </NativeSelectOption>
      {lines.map((line) => (
        <NativeSelectOption key={line.id} value={line.id}>
          {line.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
