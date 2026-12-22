import { expect, it } from "vitest";
import {
  buildContactDetailGroups,
  buildEmploymentGroups,
  buildPurchasePreferenceGroups,
  type ContactDetailView,
} from "./contact-detail-fields";

const contact: ContactDetailView = {
  email: null,
  financingPreference: null,
  mobilePhone1: null,
  mobilePhone2: null,
  mobilePhone3: null,
  whatsappNumber: null,
  viberNumber: null,
  instagramHandle: null,
  facebookHandle: null,
  preferredContactMethods: [],
  companyName: "COMPANY",
  birthDate: null,
  gender: null,
  civilStatus: null,
  citizenship: null,
  landline: null,
  currentAddressLine1: null,
  currentBarangay: null,
  currentCity: null,
  currentProvince: null,
  currentPostalCode: null,
  currentCountry: null,
  purchaseType: "residential",
  budgetMin: null,
  budgetMax: "2300000",
  employmentType: "Private Company Employee",
  annualIncome: "0",
};

it("does not offer empty email and phone slots for unselected channels", () => {
  const groups = buildContactDetailGroups(contact);
  const fields = groups.find((group) => group.heading === "Contact")!.fields;
  expect(fields.map((field) => field.label)).toEqual(["Contact channels"]);
  expect(groups.find((group) => group.heading === "Personal")!.fields).toContainEqual({
    label: "Business name",
    name: "companyName",
    value: "COMPANY",
  });
});

it("shows selected channels and retains saved numbers from other channels", () => {
  const groups = buildContactDetailGroups({
    ...contact,
    preferredContactMethods: ["instagram", "email", "phone"],
    mobilePhone3: "09171234567",
  });
  const fields = groups.find((group) => group.heading === "Contact")!.fields;
  expect(fields.map((field) => field.label)).toEqual([
    "Email",
    "Mobile phone 1",
    "Mobile phone 3",
    "Instagram",
    "Contact channels",
  ]);
  expect(fields.find((field) => field.label === "Instagram")!.value).toBeNull();
  expect(fields.find((field) => field.label === "Mobile phone 3")!.value).toBe("+63 917 123 4567");
});

it("shows what they look for: property type, then budget", () => {
  const fields = buildPurchasePreferenceGroups(contact).flatMap((group) => group.fields);
  expect(fields.map((field) => field.label)).toEqual(["Property type", "Budget"]);
  expect(fields[0].value).toBe("Residential");
  expect(fields[1].value).toBeTruthy();
});

it("keeps employment and zero income visible using the current form labels", () => {
  const fields = buildEmploymentGroups(contact).flatMap((group) => group.fields);
  expect(fields[0]).toEqual({
    label: "Employment",
    name: "employmentType",
    value: "Private Company Employee",
  });
  expect(fields[1].value).toBe("₱0");
});
