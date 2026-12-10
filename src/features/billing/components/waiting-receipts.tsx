"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ListRow, RowList } from "@/components/common/list-row";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { notify } from "@/components/ui/toast";
import { VoidReceiptButton } from "@/features/receipts/components/void-receipt-button";
import { recordFromReceipt } from "../actions/billing.actions";
import { calendarDate, peso } from "../lib/format";
import { paymentMethodLabels } from "../schemas/billing.schema";

/**
 * ARs for this opportunity not yet recorded as payments. Record from AR turns one into a payment
 * with its own figures and slip, so the reservation is never typed in again by hand.
 */
export function WaitingReceipts({
  receipts,
  canRecord,
}: {
  receipts: readonly { id: string; amount: string; paidOn: string; method: string }[];
  /** Billing managers on a saved bill. */
  canRecord: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Panel title="Waiting ARs" meta={String(receipts.length)}>
      <RowList>
        {receipts.map((receipt) => (
          <ListRow
            key={receipt.id}
            title={peso(receipt.amount)}
            meta={[
              calendarDate(receipt.paidOn),
              paymentMethodLabels[receipt.method as keyof typeof paymentMethodLabels] ??
                receipt.method,
            ]}
            actions={
              canRecord && (
                <>
                  <VoidReceiptButton receiptId={receipt.id} />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const result = await recordFromReceipt(receipt.id);
                        if (!result.success) return void notify(result.error.message, "error");
                        notify(result.data.message, "success");
                        router.refresh();
                      })
                    }
                  >
                    Record from AR
                  </Button>
                </>
              )
            }
          />
        ))}
      </RowList>
    </Panel>
  );
}
