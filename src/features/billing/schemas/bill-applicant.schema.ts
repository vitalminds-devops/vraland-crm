import { z } from "zod";

const text = z.string().trim().max(255).default("");
/** Names in capitals, like contacts' names, whether saved now or read from an older bill. */
const name = text.transform((value) => value.toUpperCase());
const date = z.union([z.iso.date(), z.literal("")]).default("");
const email = z.union([z.email(), z.literal("")]).default("");

export const billApplicantSchema = z.object({
  lastName: name,
  firstName: name,
  middleName: name,
  completeAddress: z.string().trim().max(1000).default(""),
  prcLicenseNumber: text,
  prcExpirationDate: date,
  gender: text,
  landline: text,
  citizenship: text,
  birthDate: date,
  civilStatus: text,
  mobileNumber: text,
  emailAddress: email,
  tinNumber: text,
});

export type BillApplicant = z.output<typeof billApplicantSchema>;
