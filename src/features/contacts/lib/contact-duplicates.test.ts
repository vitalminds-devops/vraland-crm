import { expect, it } from "vitest";

import { findDuplicateInSet, type DuplicateCandidate } from "./contact-duplicates";

const ana: DuplicateCandidate = {
  id: "c1",
  contactCode: "C-1",
  firstName: "Ana",
  lastName: "Cruz",
  email: "ana@example.com",
  mobilePhone1: "09365025486",
};

it("blocks a second contact with the same email", () => {
  expect(
    findDuplicateInSet([ana], { firstName: "Ben", lastName: "Reyes", email: "ANA@example.com" }),
  ).toMatchObject({ kind: "exact", reason: "email" });
});

it("only warns about a shared mobile number, which family members often have", () => {
  expect(
    findDuplicateInSet([ana], {
      firstName: "Ben",
      lastName: "Cruz",
      mobilePhone1: "+63 936 502 5486",
    }),
  ).toMatchObject({ kind: "possible", reason: "mobile", contact: { contactCode: "C-1" } });
});

it("still finds a shared email past an earlier shared mobile", () => {
  const ben = { ...ana, id: "c2", contactCode: "C-2", email: "ben@example.com" };
  expect(
    findDuplicateInSet([ana, ben], {
      firstName: "Carl",
      lastName: "Diaz",
      email: "ben@example.com",
      mobilePhone1: "09365025486",
    }),
  ).toMatchObject({ kind: "exact", contact: { contactCode: "C-2" } });
});

it("only warns about the same name", () => {
  expect(findDuplicateInSet([ana], { firstName: "ana", lastName: "cruz" })).toMatchObject({
    kind: "possible",
    reason: "name",
  });
});
