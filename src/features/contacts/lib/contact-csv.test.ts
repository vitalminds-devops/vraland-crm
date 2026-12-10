import { describe, expect, it } from "vitest";

import { csvCell, unguardCell } from "./contact-csv";

describe("unguardCell", () => {
  it("strips the guard csvCell added, and nothing else", () => {
    expect(unguardCell("'=HYPERLINK(1)")).toBe("=HYPERLINK(1)");
    expect(unguardCell("'@SUM(A1)")).toBe("@SUM(A1)");
    expect(unguardCell("O'Brien")).toBe("O'Brien");
    expect(unguardCell("'quoted'")).toBe("'quoted'");
  });
});

describe("csvCell", () => {
  it("doubles quotes so a value cannot shift columns", () => {
    expect(csvCell('ACME "Prime"')).toBe('"ACME ""Prime"""');
  });

  it("neutralises formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
    expect(csvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(csvCell("+cmd|' /C calc'!A0")).toBe(`"'+cmd|' /C calc'!A0"`);
  });

  it("keeps phone numbers and negative numbers intact", () => {
    expect(csvCell("+63 917 123 4567")).toBe('"+63 917 123 4567"');
    expect(csvCell("-500")).toBe('"-500"');
    expect(csvCell("")).toBe('""');
  });
});

it("exports who a contact is assigned to beside its team lead", async () => {
  const { serializeContactsCsv } = await import("./contact-csv");
  const csv = serializeContactsCsv([
    {
      firstName: "Ana",
      lastName: "Cruz",
      companyName: "Cruz Trading",
      agentUserId: "agent-1",
      assignedFirstName: "Juan",
      assignedLastName: "Reyes",
      brokerUserId: "lead-1",
      brokerFirstName: "Mira",
      brokerLastName: "Lim",
    },
  ]);
  const [header, row] = csv.trim().split(/\r?\n/);
  const cell = (name: string) =>
    row.split(",")[header.split(",").indexOf(name)].replace(/^"|"$/g, "");
  expect(cell("assigned_first_name")).toBe("Juan");
  expect(cell("broker_first_name")).toBe("Mira");
  expect(cell("business_name")).toBe("Cruz Trading");
});

it("imports a business name from new and older files", async () => {
  const { parseContactCsvRow } = await import("./contact-csv");
  const base = { first_name: "Ana", last_name: "Cruz" };
  const read = (row: Record<string, string>) => {
    const result = parseContactCsvRow({ ...base, ...row });
    return result.success ? result.data.companyName : "invalid";
  };
  expect(read({ business_name: "Cruz Trading" })).toBe("Cruz Trading");
  expect(read({ company_name: "Old Trading" })).toBe("Old Trading");
});

it("imports names in capitals, as the contact form saves them", async () => {
  const { parseContactCsvRow } = await import("./contact-csv");
  const result = parseContactCsvRow({
    first_name: "Ana ",
    middle_name: "reyes",
    last_name: "Cruz",
  });
  expect(result.success && result.data).toMatchObject({
    firstName: "ANA",
    middleName: "REYES",
    lastName: "CRUZ",
  });
});
