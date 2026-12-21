import type { DotBadgeTone } from "@/components/ui/dot-badge";

/** Each payment type's colour, so a reservation, a monthly and a full payment tell apart at a glance. */
export const paymentTypeTone: Record<string, DotBadgeTone> = {
  reservation: "amber",
  downpayment: "purple",
  monthly: "blue",
  full_payment: "green",
};
