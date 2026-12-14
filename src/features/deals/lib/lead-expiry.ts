import { manilaDate } from "@/lib/utils/manila-time";

/** A lead left this many days in Leads, with no payment, is marked lost. */
export const LEAD_EXPIRY_DAYS = 30;

const DAY = 86_400_000;

/**
 * Manila days from today to the lead's expiry date (leadExpiresOn), so the count and the date shown
 * beside it always agree; 0 on the day it expires and after.
 */
export function leadDaysLeft(enteredLeads: Date | string, now = new Date()): number {
  const days = (Date.parse(leadExpiresOn(enteredLeads)) - Date.parse(manilaDate(now))) / DAY;
  return Math.max(0, Math.round(days));
}

/** The Manila date (yyyy-MM-dd) a lead expires on: LEAD_EXPIRY_DAYS after it entered Leads. */
export function leadExpiresOn(enteredLeads: Date | string): string {
  return manilaDate(new Date(new Date(enteredLeads).getTime() + LEAD_EXPIRY_DAYS * DAY));
}
