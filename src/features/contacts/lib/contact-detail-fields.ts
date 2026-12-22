import { formatMoney } from "@/lib/utils/money";
import { manilaToday } from "@/lib/utils/manila-time";
import {
  ageOn,
  budgetRangeLabelFor,
  channelLabel,
  financingPreferenceLabels,
  purchaseTypeLabels,
} from "./contact-options";
import {
  facebookHref,
  formatPesoRange,
  formatPhone,
  instagramHref,
  phoneHref,
  socialHandle,
  viberHref,
  whatsappHref,
} from "./format";
import type { InfoFieldGroup } from "../components/info-card";
import type { InfoFieldSpec } from "../components/info-field";

export type ContactDetailView = {
  email: string | null;
  mobilePhone1: string | null;
  mobilePhone2: string | null;
  mobilePhone3: string | null;
  whatsappNumber: string | null;
  viberNumber: string | null;
  instagramHandle: string | null;
  facebookHandle: string | null;
  preferredContactMethods: readonly string[];
  companyName: string | null;
  birthDate: string | null;
  gender: string | null;
  civilStatus: string | null;
  spouseName?: string | null;
  citizenship: string | null;
  landline: string | null;
  prcLicenseNumber?: string | null;
  currentAddressLine1: string | null;
  currentBarangay: string | null;
  currentCity: string | null;
  currentProvince: string | null;
  currentPostalCode: string | null;
  currentCountry: string | null;
  purchaseType: string | null;
  budgetMin: string | null;
  budgetMax: string | null;
  employmentType: string | null;
  financingPreference: string | null;
  annualIncome: string | null;
};

function titleize(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.replaceAll("_", " ").replace(/^./, (char) => char.toUpperCase());
}

/** Composes the multi-line postal address, skipping blank parts. */
function formatAddress(c: ContactDetailView): string | null {
  const parts = [
    c.currentAddressLine1,
    c.currentBarangay,
    c.currentCity,
    c.currentProvince,
    c.currentPostalCode,
    c.currentCountry,
  ].filter((part): part is string => Boolean(part && part.trim()));
  return parts.length ? parts.join(", ") : null;
}

/** Personal details, selected contact channels and address from the contact form. */
export function buildContactDetailGroups(c: ContactDetailView): InfoFieldGroup[] {
  const methods = c.preferredContactMethods.map(channelLabel);

  const phoneFields = [
    {
      label: "Mobile phone 1",
      name: "mobilePhone1",
      value: c.mobilePhone1,
      variant: "phone" as const,
    },
    {
      label: "Mobile phone 2",
      name: "mobilePhone2",
      value: c.mobilePhone2,
      variant: "phone" as const,
    },
    {
      label: "Mobile phone 3",
      name: "mobilePhone3",
      value: c.mobilePhone3,
      variant: "phone" as const,
    },
  ]
    .filter(
      (field, index) =>
        field.value?.trim() || (index === 0 && c.preferredContactMethods.includes("phone")),
    )
    .map((field) => ({
      ...field,
      href: phoneHref(field.value) ?? undefined,
      value: formatPhone(field.value) ?? field.value,
    }));

  const hasValue = (value: string | null) => Boolean(value && value.trim());
  const channelFields: InfoFieldSpec[] = [];
  if (hasValue(c.landline) || c.preferredContactMethods.includes("landline")) {
    channelFields.push({
      label: "Landline",
      name: "landline",
      value: c.landline,
      variant: "phone",
      href: phoneHref(c.landline) ?? undefined,
    });
  }
  if (hasValue(c.whatsappNumber) || c.preferredContactMethods.includes("whatsapp")) {
    channelFields.push({
      label: "WhatsApp",
      value: formatPhone(c.whatsappNumber) ?? c.whatsappNumber,
      variant: "phone",
      href: whatsappHref(c.whatsappNumber) ?? undefined,
    });
  }
  if (hasValue(c.viberNumber) || c.preferredContactMethods.includes("viber")) {
    channelFields.push({
      label: "Viber",
      value: formatPhone(c.viberNumber) ?? c.viberNumber,
      variant: "phone",
      href: viberHref(c.viberNumber) ?? undefined,
    });
  }
  if (hasValue(c.instagramHandle) || c.preferredContactMethods.includes("instagram")) {
    channelFields.push({
      label: "Instagram",
      value: socialHandle(c.instagramHandle) ? `@${socialHandle(c.instagramHandle)}` : null,
      variant: "link",
      href: instagramHref(c.instagramHandle) ?? undefined,
    });
  }
  if (hasValue(c.facebookHandle) || c.preferredContactMethods.includes("facebook")) {
    channelFields.push({
      label: "Facebook",
      value: socialHandle(c.facebookHandle) ?? c.facebookHandle,
      variant: "link",
      href: facebookHref(c.facebookHandle) ?? undefined,
    });
  }

  const age = ageOn(c.birthDate, manilaToday());
  return [
    {
      heading: "Personal",
      fields: [
        {
          label: "Date of birth",
          name: "birthDate",
          value: c.birthDate ? (age === null ? c.birthDate : `${c.birthDate} (age ${age})`) : null,
        },
        { label: "Gender", name: "gender", value: c.gender },
        { label: "Civil status", name: "civilStatus", value: c.civilStatus },
        { label: "Spouse", name: "spouseFirstName", value: c.spouseName ?? null },
        { label: "Citizenship", name: "citizenship", value: c.citizenship },
        { label: "PRC license", name: "prcLicenseNumber", value: c.prcLicenseNumber ?? null },
        { label: "Business name", name: "companyName", value: c.companyName },
      ],
    },
    {
      heading: "Contact",
      fields: [
        ...(hasValue(c.email) || c.preferredContactMethods.includes("email")
          ? [
              {
                label: "Email",
                name: "email",
                value: c.email,
                variant: "email" as const,
                href: c.email ? `mailto:${c.email}` : undefined,
              },
            ]
          : []),
        ...phoneFields,
        ...channelFields,
        {
          label: "Contact channels",
          name: "preferredContactMethods",
          value: methods.length ? methods.join(", ") : null,
          variant: "chips",
          items: methods,
        },
      ],
    },
    {
      heading: "Address",
      fields: [
        {
          label: "Current address",
          name: "currentAddressLine1",
          value: formatAddress(c),
          variant: "long",
          wide: true,
        },
      ],
    },
  ];
}

/** What the contact is looking for: the property type, then the budget. */
export function buildPurchasePreferenceGroups(c: ContactDetailView): InfoFieldGroup[] {
  return [
    {
      heading: "Looking for",
      fields: [
        {
          label: "Property type",
          name: "purchaseType",
          value: c.purchaseType
            ? (purchaseTypeLabels[c.purchaseType as keyof typeof purchaseTypeLabels] ??
              titleize(c.purchaseType))
            : null,
        },
        {
          label: "Budget",
          name: "budgetMax",
          value:
            budgetRangeLabelFor(c.budgetMin, c.budgetMax) ??
            formatPesoRange(c.budgetMin, c.budgetMax),
        },
      ],
    },
  ];
}

/** Whether they can buy: their employment, income and how they will pay. */
export function buildEmploymentGroups(c: ContactDetailView): InfoFieldGroup[] {
  return [
    {
      heading: "Buying capacity",
      fields: [
        { label: "Employment", name: "employmentType", value: c.employmentType },
        { label: "Annual income", name: "annualIncome", value: formatMoney(c.annualIncome) },
        {
          label: "Financing",
          name: "financingPreference",
          value: c.financingPreference
            ? (financingPreferenceLabels[
                c.financingPreference as keyof typeof financingPreferenceLabels
              ] ?? titleize(c.financingPreference))
            : null,
        },
      ],
    },
  ];
}
