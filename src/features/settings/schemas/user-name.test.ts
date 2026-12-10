import { expect, it } from "vitest";
import { accountProfileSchema } from "@/features/account/schemas/account.schema";
import { agentAccountSchema, userSchema } from "./settings.schema";

it("saves users' names in capitals, from Settings and from their profile", () => {
  const account = {
    firstName: " Ana ",
    lastName: "dela Cruz",
    email: "ana@example.com",
    password: "a-long-password",
    brokerId: "",
    validUntil: "2027-01-01",
    documents: [],
    roleIds: ["12345678-1234-4234-8234-123456789abc"],
  };
  for (const schema of [userSchema, agentAccountSchema]) {
    const result = schema.safeParse(account);
    expect(result.success && [result.data.firstName, result.data.lastName]).toEqual([
      "ANA",
      "DELA CRUZ",
    ]);
  }
  expect(
    accountProfileSchema.parse({ firstName: "ana", lastName: "Cruz", phone: "" }),
  ).toMatchObject({ firstName: "ANA", lastName: "CRUZ" });
});
