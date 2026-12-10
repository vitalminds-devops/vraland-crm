"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toast";
import { voidReceipt } from "../actions/receipt-void.actions";

export function VoidReceiptButton({ receiptId }: { receiptId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("Void this AR? Its units go back on sale.")) return;
        start(async () => {
          const result = await voidReceipt(receiptId);
          if (!result.success) return void notify(result.error.message, "error");
          notify("AR voided.", "success");
          router.refresh();
        });
      }}
    >
      Void AR
    </Button>
  );
}
