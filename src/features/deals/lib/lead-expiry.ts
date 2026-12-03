import { manilaDate } from "@/lib/utils/manila-time";

/** A lead left this many days in Leads, with no payment, is marked lost. */
export const LEAD_EXPIRY_DAYS = 30;

const DAY = 86_400_000;

/** Whole days a lead has before it expires, from when it entered Leads; 0 once it is due. */
export function leadDaysLeft(enteredLeads: Date | string, now = new Date()): number {
  const elapsed = Math.floor((now.getTime() - new Date(enteredLeads).getTime()) / DAY);
  return Math.max(0, LEAD_EXPIRY_DAYS - elapsed);
}

/** The Manila date (yyyy-MM-dd) a lead expires on: LEAD_EXPIRY_DAYS after it entered Leads. */
export function leadExpiresOn(enteredLeads: Date | string): string {
  return manilaDate(new Date(new Date(enteredLeads).getTime() + LEAD_EXPIRY_DAYS * DAY));
}
