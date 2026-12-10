"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Modal } from "@/components/ui/modal";

/**
 * New AR's first step, Buyer, opened from the page header. Its list is rendered on the server
 * from the address (`new=1`, with `buyer` as the search), so closing it goes back to the ARs.
 */
export function NewReceiptDialog({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <Modal
      open
      onOpenChange={(open) => !open && router.push("/paperwork?tab=ar")}
      title="New acknowledgement receipt"
      className="max-w-xl"
    >
      {children}
    </Modal>
  );
}
