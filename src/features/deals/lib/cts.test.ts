import PizZip from "pizzip";
import { expect, it } from "vitest";

import { ctsFields, ctsTemplateError, fillCts, ordinal, type CtsInput } from "./cts";

const input: CtsInput = {
  buyer: {
    name: "Ana Cruz",
    citizenship: "",
    spouse: "",
    address: "Calapan",
    phone: "0917",
    email: "",
    tin: "",
  },
  units: [
    { type: "Studio", code: "103", floor: "1st floor", area: "36.50" },
    { type: "Studio", code: "104", floor: "1st floor", area: null },
  ],
  bill: { itemsTotal: "1000000", reservationDiscount: "0", vatAmount: "120000" },
  schedule: [
    { label: "Reservation", amount: "20000" },
    { label: "Month 1", amount: "30000" },
    { label: "Month 2", amount: "30000" },
    { label: "Balance", amount: "1040000" },
  ],
  signing: { on: "2026-12-04", place: "Calapan City" },
};

it("fills the price, down payment and balance so they add up", () => {
  const fields = ctsFields(input);
  expect(fields).toMatchObject({
    buyer_citizenship: "Filipino",
    buyer_spouse: "_______________",
    unit_type: "Studio",
    unit_code: "103, 104",
    floor: "1st floor",
    floor_area: "36.5 sq m",
    price: "1,120,000.00",
    price_net: "1,000,000.00",
    reservation: "20,000.00",
    down_payment: "60,000.00",
    months: "2",
    months_words: "TWO",
    first_installment: "30,000.00",
    first_installment_words: "THIRTY THOUSAND",
    balance: "1,040,000.00",
    signing_day: "4th",
    signing_month: "December",
    signing_year: "2026",
    signing_place: "Calapan City",
  });
});

const docx = (body: string) => {
  const zip = new PizZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${body}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generate({ type: "uint8array" });
};

it("fills a Word file and leaves unknown fields blank", () => {
  const out = fillCts(docx("Sold to {buyer_name} for {price}{unknown}."), ctsFields(input));
  expect(new PizZip(out).file("word/document.xml")!.asText()).toContain(
    "Sold to Ana Cruz for 1,120,000.00.",
  );
});

it("rejects files that aren't fillable Word templates", () => {
  expect(ctsTemplateError(docx("{buyer_name}"))).toBeNull();
  expect(ctsTemplateError(new Uint8Array([1, 2, 3]))).toBe("Choose a Word file (.docx).");
  expect(ctsTemplateError(docx("{buyer_name"))).toMatch(/^Fix these fields/);
});

it("writes the day as contracts do", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual([
    "1st",
    "2nd",
    "3rd",
    "4th",
    "11th",
    "12th",
    "13th",
    "21st",
    "22nd",
    "23rd",
    "31st",
  ]);
});

it("names a married buyer's spouse", () => {
  expect(ctsFields({ ...input, buyer: { ...input.buyer, spouse: "BEN CRUZ" } }).buyer_spouse).toBe(
    "BEN CRUZ",
  );
});
