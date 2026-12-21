import type { DotBadgeTone } from "@/components/ui/dot-badge";

/**
 * Each payment type's colour, as Properties colours units: a reservation orange (Reserved), a
 * monthly dark blue, a full payment green (Sold out).
 */
export const paymentTypeTone: Record<string, DotBadgeTone> = {
  reservation: "orange",
  downpayment: "purple",
  monthly: "brand",
  full_payment: "emerald",
};
