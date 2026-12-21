import PizZip from "pizzip";
import { expect, it } from "vitest";
import { appendScheduleTable } from "./schedule-table";

const docx = (body: string) => {
  const zip = new PizZip();
  zip.file("word/document.xml", `<w:document><w:body>${body}<w:sectPr/></w:body></w:document>`);
  return zip.generate({ type: "uint8array" });
};
const xmlOf = (file: Uint8Array) => new PizZip(file).file("word/document.xml")!.asText();
const table = {
  schedule: [
    {
      no: "0",
      label: "Reservation Deposit",
      due: "09-Dec-26",
      amount: "1.00",
      misc: "-",
      total: "1.00",
    },
  ],
  schedule_months: "0",
  schedule_total: "1.00",
  schedule_misc_total: "",
  schedule_grand_total: "1.00",
};

it("adds the payment schedule before the buyer's signature when the template has none", () => {
  const filled = docx(
    "<w:p><w:r><w:t>Paid</w:t></w:r></w:p><w:p><w:r><w:t>Buyer's signature</w:t></w:r></w:p>",
  );
  const xml = xmlOf(appendScheduleTable(filled, filled, table));
  expect(xml).not.toContain("PAYMENT SCHEDULE");
  expect(xml.indexOf("<w:tbl>")).toBeGreaterThan(xml.indexOf("Paid"));
  expect(xml.indexOf("<w:tbl>")).toBeLessThan(xml.indexOf("Buyer"));
  expect(xml).toContain("Reservation Deposit");
  expect(xml.indexOf("<w:tbl>")).toBeLessThan(xml.indexOf("<w:sectPr"));
});

it("leaves a template with its own schedule loop, or no schedule, alone", () => {
  const filled = docx("<w:p/>");
  const own = docx("<w:p><w:r><w:t>{#sche</w:t></w:r><w:r><w:t>dule}{/schedule}</w:t></w:r></w:p>");
  expect(appendScheduleTable(filled, own, table)).toBe(filled);
  expect(appendScheduleTable(filled, filled, { ...table, schedule: [] })).toBe(filled);
});

it("keeps two blank lines between the buyer's signature line and their name", () => {
  const blank = "<w:p><w:pPr/></w:p>";
  const filled = docx(
    `<w:p><w:r><w:t>Buyer's signature</w:t></w:r></w:p>${blank.repeat(5)}<w:p><w:r><w:t>CRUZ</w:t></w:r></w:p>`,
  );
  const xml = xmlOf(appendScheduleTable(filled, filled, table));
  const between = xml.slice(xml.indexOf("Buyer"), xml.indexOf("CRUZ"));
  expect(between.split(blank).length - 1).toBe(2);
});
