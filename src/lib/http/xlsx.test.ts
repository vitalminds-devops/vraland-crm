import { describe, expect, it } from "vitest";
import { columnName, escapeXml, sheetXml, xlsxBytes } from "./xlsx";

describe("columnName", () => {
  it.each([
    [0, "A"],
    [25, "Z"],
    [26, "AA"],
    [27, "AB"],
    [701, "ZZ"],
    [702, "AAA"],
  ])("names column %i %s", (index, name) => expect(columnName(index)).toBe(name));
});

describe("sheetXml", () => {
  const xml = sheetXml([
    ["Opportunity", "Total"],
    ["OPP-1 <&>", "2,877,500.00"],
    ["=HYPERLINK(1)", 12],
  ]);

  it("stores amounts as numbers with a money format, and headings bold", () => {
    expect(xml).toContain('<c r="B2" s="2"><v>2877500.00</v></c>');
    expect(xml).toContain('<c r="A1" t="inlineStr" s="1">');
    expect(xml).toContain('<c r="B3"><v>12</v></c>');
  });

  it("escapes text and never writes a formula", () => {
    expect(xml).toContain("OPP-1 &lt;&amp;&gt;");
    expect(xml).not.toContain("<f>");
    expect(xml).toContain("=HYPERLINK(1)</t>");
  });

  it("sizes each column to its longest value", () => {
    expect(xml).toContain('<col min="1" max="1" width="15" customWidth="1"/>');
  });
});

it("is a zip whose entries read back", () => {
  const bytes = xlsxBytes([["A"], ["1.00"]]);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  // The sheet is the last entry, stored as written.
  expect(bytes.toString("utf8")).toContain("<sheetData>");
});

describe("escapeXml", () => {
  it("drops characters Excel refuses and keeps whole emoji", () => {
    expect(escapeXml("a\u0001b￿c\ud800d")).toBe("abcd");
    expect(escapeXml("ok 😀")).toBe("ok 😀");
  });

  it("cuts a cell at Excel's 32,767 characters without splitting an emoji", () => {
    expect(escapeXml("x".repeat(40_000))).toHaveLength(32_767);
    expect(escapeXml(`${"x".repeat(32_766)}😀`)).toHaveLength(32_766);
  });
});
