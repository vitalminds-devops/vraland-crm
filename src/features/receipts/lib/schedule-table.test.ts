import PizZip from "pizzip";
import { expect, it } from "vitest";
import { appendScheduleTable, keepTogether, unbroken } from "./schedule-table";

const docx = (body: string) => {
  const zip = new PizZip();
  zip.file("word/document.xml", `<w:document><w:body>${body}<w:sectPr/></w:body></w:document>`);
  return zip.generate({ type: "uint8array" });
};
// Non-breaking spaces read as plain ones, so the checks below read as the document does.
const xmlOf = (file: Uint8Array) =>
  new PizZip(file)
    .file("word/document.xml")!
    .asText()
    .replace(/\u00a0/g, " ");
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
  // Kept with the block, so each blank line now carries keepNext.
  expect(between.split("<w:p><w:pPr><w:keepNext/><w:keepLines/></w:pPr></w:p>").length - 1).toBe(2);
});

it("keeps the signature block together, in the order Word expects, up to the page setup", () => {
  const xml =
    "<w:p><w:r><w:t>RECEIVED BY:</w:t></w:r></w:p>" +
    '<w:p w:rsidR="1"><w:pPr><w:pStyle w:val="Body"/><w:keepNext/><w:jc w:val="left"/></w:pPr><w:r><w:t>Name</w:t></w:r></w:p>' +
    '<w:p><w:pPr><w:jc w:val="left"/></w:pPr><w:r><w:t>Date Received</w:t></w:r></w:p>' +
    '<w:sectPr><w:pgSz w:w="12240"/></w:sectPr>';
  const kept = keepTogether(xml);
  expect(kept).toContain(
    "<w:p><w:pPr><w:keepNext/><w:keepLines/></w:pPr><w:r><w:t>RECEIVED BY:</w:t>",
  );
  // After the style, and the template's own keepNext not doubled.
  expect(kept).toContain(
    '<w:pPr><w:pStyle w:val="Body"/><w:keepNext/><w:keepLines/><w:jc w:val="left"/></w:pPr>',
  );
  expect(kept).toContain("<w:pPr><w:keepNext/><w:keepLines/><w:jc");
  expect(kept.match(/<w:keepNext\/>/g)).toHaveLength(3);
  expect(kept.endsWith('<w:sectPr><w:pgSz w:w="12240"/></w:sectPr>')).toBe(true);
});

it("adds a Status column and lines through the paid payments", () => {
  const filled = docx("<w:p><w:r><w:t>Buyer's signature</w:t></w:r></w:p>");
  const xml = xmlOf(
    appendScheduleTable(filled, filled, {
      ...table,
      schedule: [
        {
          no: "0",
          label: "Reservation Deposit",
          due: "14-Dec-26",
          amount: "5,000.00",
          misc: "-",
          total: "5,000.00",
          status: "PAID",
        },
        {
          no: "1",
          label: "Monthly Downpayment",
          due: "14-Jan-27",
          amount: "1,793.33",
          misc: "-",
          total: "1,793.33",
          status: "UNPAID",
        },
      ],
    }),
  );
  expect(xml).toContain(">STATUS<");
  const paidRow = xml.slice(xml.indexOf("Reservation Deposit") - 600, xml.indexOf(">PAID<"));
  expect(paidRow).toContain("<w:strike/>");
  const unpaidRow = xml.slice(xml.indexOf("Monthly Downpayment"), xml.indexOf(">UNPAID<"));
  expect(unpaidRow).not.toContain("<w:strike/>");
});

it("keeps dates and names on one line: non-breaking hyphens and spaces", () => {
  expect(unbroken("23-Dec-26")).toBe(
    '<w:t xml:space="preserve">23</w:t><w:noBreakHyphen/><w:t xml:space="preserve">Dec</w:t><w:noBreakHyphen/><w:t xml:space="preserve">26</w:t>',
  );
  expect(unbroken("Monthly Downpayment & MCC")).toBe(
    '<w:t xml:space="preserve">Monthly\u00a0Downpayment\u00a0&amp;\u00a0MCC</w:t>',
  );
});
