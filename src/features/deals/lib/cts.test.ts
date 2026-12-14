import PizZip from "pizzip";
import { describe, expect, it } from "vitest";

import {
  civilStatusPhrase,
  ctsFields,
  ctsTemplateError,
  fillCts,
  latestBuyer,
  ordinal,
  unitArea,
  floorArea,
  forLine,
  type CtsInput,
  type ScheduleLine,
} from "./cts";

const input: CtsInput = {
  buyer: {
    name: "Ana Cruz",
    citizenship: "",
    spouse: "",
    civilStatus: "",
    address: "Calapan",
    phone: "0917",
    email: "",
    tin: "",
  },
  units: [
    { type: "Studio", code: "103", floor: "1st floor", area: "36.50" },
    { type: "Studio", code: "104", floor: "1st floor", area: null },
  ],
  bill: {
    itemsTotal: "1000000",
    reservationDiscount: "0",
    vatAmount: "120000",
    miscellaneousFee: "0",
  },
  schedule: [
    { label: "Reservation", amount: "20000" },
    { label: "Month 1", amount: "30000" },
    { label: "Month 2", amount: "30000" },
    { label: "Balance", amount: "1040000" },
  ],
  signing: { on: "2026-12-04", place: "Calapan City" },
};

it("fills the price, the down payment (the reservation) and the balance after it", () => {
  const fields = ctsFields(input);
  expect(fields).toMatchObject({
    buyer_citizenship: "",
    buyer_spouse: "",
    unit_type: "Studio",
    unit_code: "103, 104",
    units: "Studio – 103, Studio – 104",
    floor: "1st floor",
    floor_area: "103 36.5 sq m",
    price: "1,120,000.00",
    price_net: "1,000,000.00",
    reservation: "20,000.00",
    down_payment: "20,000.00",
    months: "2",
    months_words: "TWO",
    first_installment: "30,000.00",
    first_installment_words: "THIRTY THOUSAND",
    balance: "1,100,000.00",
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

it("names a married buyer's spouse in capitals, however it was typed", () => {
  const fields = ctsFields({
    ...input,
    buyer: { ...input.buyer, civilStatus: "Married", spouse: "mariphe morillo goco" },
  });
  expect(fields.buyer_spouse).toBe("MARIPHE MORILLO GOCO");
  expect(fields.buyer_civil_status).toBe("married to MARIPHE MORILLO GOCO");
});

describe("the buyer as last edited", () => {
  const details = (name: string, address = "") => ({
    name,
    citizenship: "",
    address,
    phone: "",
    email: "",
    tin: "",
    civilStatus: "",
  });
  const older = new Date("2026-12-01T00:00:00Z");
  const newer = new Date("2026-12-04T00:00:00Z");

  it("takes the contact when it was edited after the bill", () => {
    expect(
      latestBuyer(
        { details: details("ANA CRUZ-REYES", "Lalud"), savedAt: newer },
        { details: details("ANA CRUZ", "Calapan"), savedAt: older },
      ),
    ).toMatchObject({ name: "ANA CRUZ-REYES", address: "Lalud" });
  });

  it("takes the bill's details when they were saved last, and fills gaps from the contact", () => {
    expect(
      latestBuyer(
        { details: details("ANA CRUZ", "Lalud"), savedAt: older },
        { details: details("ANA M. CRUZ"), savedAt: newer },
      ),
    ).toMatchObject({ name: "ANA M. CRUZ", address: "Lalud" });
  });

  it("uses the contact alone when the bill has no applicant details", () => {
    expect(latestBuyer({ details: details("ANA CRUZ"), savedAt: older }, null).name).toBe(
      "ANA CRUZ",
    );
  });
});

it("says a buyer's civil status as a contract does", () => {
  expect(civilStatusPhrase("Single", "")).toBe("single");
  expect(civilStatusPhrase("Married", "BEN CRUZ")).toBe("married to BEN CRUZ");
  expect(civilStatusPhrase("Married", "")).toBe("married");
  expect(civilStatusPhrase("Widowed", "")).toBe("widowed");
  expect(civilStatusPhrase("", "")).toBe("");
});

it("drops an empty field and its comma where the template wraps it", () => {
  const template = docx(
    "{buyer_name}{#buyer_citizenship}, {buyer_citizenship}{/buyer_citizenship}, of legal age{#buyer_civil_status}, {buyer_civil_status}{/buyer_civil_status}, with address",
  );
  const read = (buyer: Partial<CtsInput["buyer"]>) =>
    new PizZip(fillCts(template, ctsFields({ ...input, buyer: { ...input.buyer, ...buyer } })))
      .file("word/document.xml")!
      .asText()
      .replace(/<[^>]+>/g, "");
  expect(read({ civilStatus: "Single" })).toBe("Ana Cruz, of legal age, single, with address");
  expect(read({ citizenship: "Filipino", civilStatus: "Married", spouse: "BEN CRUZ" })).toBe(
    "Ana Cruz, Filipino, of legal age, married to BEN CRUZ, with address",
  );
  expect(read({})).toBe("Ana Cruz, of legal age, with address");
});

it("doesn't repeat Philippines the template writes after the address", () => {
  const address = (value: string) =>
    ctsFields({ ...input, buyer: { ...input.buyer, address: value } }).buyer_address;
  expect(address("Ibaba East, Calapan City, 5200, Philippines")).toBe(
    "Ibaba East, Calapan City, 5200",
  );
  expect(address("Calapan City")).toBe("Calapan City");
});

it("finds a unit's floor area wherever it is recorded", () => {
  const none = { own: null, typeArea: null };
  expect(unitArea({ ...none, own: "36.50", typeArea: "40" })).toBe("36.50");
  expect(unitArea({ ...none, typeArea: "40" })).toBe("40");
  expect(unitArea({ ...none, placement: { w: 8, h: 6.5 } })).toBe("52.00");
  expect(unitArea({ ...none, typeDesign: { width: 8, depth: 6 } })).toBe("48.00");
  expect(unitArea(none)).toBeNull();
});

it("calls a sale with no VAT on its bill VAT-exempt", () => {
  const vat = (vatAmount: string) =>
    ctsFields({ ...input, bill: { ...input.bill, vatAmount } }).vat_clause;
  expect(vat("0")).toBe("VAT-exempt");
  expect(vat("120000")).toBe("inclusive of value-added tax (“VAT”)");
});

it("leaves zero amounts and no monthly payments empty, so the template's blanks show", () => {
  const fields = ctsFields({ ...input, schedule: [] });
  expect(fields).toMatchObject({
    down_payment: "",
    down_payment_words: "",
    first_installment: "",
    months: "",
    months_words: "",
    price: "1,120,000.00",
  });
});

it("states one unit's floor area, or the total for several", () => {
  expect(floorArea([{ code: "2A", area: "56" }])).toBe("56 sq m");
  expect(
    floorArea([
      { code: "2A", area: "56" },
      { code: "2B", area: "56" },
      { code: "3E", area: "60.5" },
    ]),
  ).toBe("172.5 sq m");
  // With one unknown, a total would be wrong: name the known ones.
  expect(
    floorArea([
      { code: "2A", area: "56" },
      { code: "2B", area: null },
    ]),
  ).toBe("2A 56 sq m");
  expect(floorArea([])).toBe("");
});

it("lists the bill's payments as they are, with their total", () => {
  const fields = ctsFields({
    ...input,
    schedule: [
      { label: "Reservation", amount: "20000", dueOn: "2026-12-04" },
      { label: "Month 1", amount: "30000", dueOn: "2027-01-04" },
      { label: "Balance", amount: "1070000", dueOn: "2027-02-04" },
    ],
  });
  expect(fields.schedule).toMatchObject([
    {
      label: "Deposit",
      due: "December 4, 2026",
      amount: "20,000.00",
      misc: "",
      total: "20,000.00",
    },
    { label: "Month 1", due: "January 4, 2027", amount: "30,000.00", misc: "", total: "30,000.00" },
    {
      label: "Balance",
      due: "February 4, 2027",
      amount: "1,070,000.00",
      misc: "",
      total: "1,070,000.00",
    },
  ]);
  expect(fields.schedule_total).toBe("1,120,000.00");
});

it("writes table indents the preview can read, only for the preview", () => {
  const template = docx("{buyer_name}");
  const zip = new PizZip(template);
  const xml = zip.file("word/document.xml")!.asText();
  zip.file(
    "word/document.xml",
    xml.replace(
      "</w:body>",
      '<w:tbl><w:tblPr><w:tblInd w:w="1800" w:type="dxa"/></w:tblPr><w:tr><w:tc><w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body>',
    ),
  );
  const withTable = zip.generate({ type: "uint8array" });
  const read = (preview: boolean) =>
    new PizZip(fillCts(withTable, ctsFields(input), { preview }))
      .file("word/document.xml")!
      .asText();
  expect(read(true)).toContain('<w:tblInd w:w="1800" w:start="1800" w:type="dxa"/>');
  expect(read(false)).toContain('<w:tblInd w:w="1800" w:type="dxa"/>');
});

it("centres a centred table in the preview by its indent", () => {
  const zip = new PizZip(docx("{buyer_name}"));
  const xml = zip.file("word/document.xml")!.asText();
  zip.file(
    "word/document.xml",
    xml.replace(
      "</w:body>",
      '<w:tbl><w:tblPr><w:tblW w:w="7200" w:type="dxa"/><w:jc w:val="center"/></w:tblPr><w:tr><w:tc><w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
        '<w:sectPr><w:pgSz w:w="12240" w:h="20160"/><w:pgMar w:top="1360" w:right="1080" w:bottom="1300" w:left="1080"/></w:sectPr></w:body>',
    ),
  );
  const out = new PizZip(
    fillCts(zip.generate({ type: "uint8array" }), ctsFields(input), { preview: true }),
  )
    .file("word/document.xml")!
    .asText();
  // (12240 − 1080 − 1080 − 7200) ÷ 2
  expect(out).toContain('<w:tblInd w:w="1440" w:start="1440" w:type="dxa"/>');
});

it("states a zero balance when the reservation covers the price", () => {
  const fields = ctsFields({
    ...input,
    bill: { itemsTotal: "100000", reservationDiscount: "0", vatAmount: "0", miscellaneousFee: "0" },
    schedule: [{ label: "Reservation", amount: "100000" }],
  });
  expect(fields).toMatchObject({ balance: "0.00", balance_words: "ZERO" });
  // No price at all leaves the template's blank.
  expect(
    ctsFields({
      ...input,
      bill: { itemsTotal: "0", reservationDiscount: "0", vatAmount: "0", miscellaneousFee: "0" },
      schedule: [],
    }).balance,
  ).toBe("");
});

it("sells one line: the others leave the price and VAT, and it keeps its share of each payment", () => {
  const result = forLine({
    lines: [
      { unitPrice: "3000000", vatRate: "12", miscellaneousFee: "0", chosen: true },
      // Parking, or another unit: a contract of its own.
      { unitPrice: "1000000", vatRate: "12", miscellaneousFee: "0", chosen: false },
    ],
    reservationDiscount: "0",
    // This line's own schedule: 3,000,000 plus 12% VAT.
    schedule: [
      { label: "Reservation", amount: "33600" },
      { label: "Month 1", amount: "33600" },
      { label: "Balance", amount: "3292800" },
    ],
  });
  expect(result.bill).toEqual({
    itemsTotal: "3000000.00",
    reservationDiscount: "0.00",
    vatAmount: "360000.00",
    miscellaneousFee: "0.00",
  });
  expect(result.schedule.map((row) => row.amount)).toEqual(["33600.00", "33600.00", "3292800.00"]);
  const fields = ctsFields({ ...input, ...result });
  expect(fields).toMatchObject({
    price: "3,360,000.00",
    reservation: "33,600.00",
    first_installment: "33,600.00",
  });
});

it("gives back each payment's miscellaneous share, leaving the reservation whole", () => {
  // A 4,800,000 unit with a 312,000 miscellaneous fee, paid within its two monthly payments.
  const result = forLine({
    lines: [
      { unitPrice: "4800000", vatRate: "0", miscellaneousFee: "312000", chosen: true },
      { unitPrice: "1000000", vatRate: "0", miscellaneousFee: "65000", chosen: false },
    ],
    reservationDiscount: "0",
    schedule: [
      { label: "Reservation", amount: "15000" },
      { label: "Month 1", amount: "256000" },
      { label: "Month 2", amount: "256000" },
      { label: "Balance", amount: "4585000" },
    ],
  });
  const total = result.schedule.reduce((sum, row) => sum + Number(row.amount), 0);
  expect(total).toBe(4_800_000);
  expect(result.schedule.map((row) => row.amount)).toEqual([
    "15000.00",
    "100000.00",
    "100000.00",
    "4585000.00",
  ]);
  expect(ctsFields({ ...input, ...result }).schedule_total).toBe("4,800,000.00");
  // Only this line's miscellaneous fee; parking's goes on its own contract.
  expect(result.bill.miscellaneousFee).toBe("312000.00");
});

it("shares the discount between the lines by price, so the contracts add up to the bill", () => {
  const lines = [
    { unitPrice: "3000000", vatRate: "0", miscellaneousFee: "0" },
    { unitPrice: "1000000", vatRate: "0", miscellaneousFee: "0" },
  ];
  const share = (chosen: number) =>
    forLine({
      lines: lines.map((line, index) => ({ ...line, chosen: index === chosen })),
      reservationDiscount: "400000",
      schedule: [],
    }).bill.reservationDiscount;
  expect([share(0), share(1)]).toEqual(["300000.00", "100000.00"]);
});

it("splits each payment's VAT out of its amount when there is VAT", () => {
  const fields = ctsFields({
    ...input,
    // 1,000,000 plus 12% VAT.
    bill: {
      itemsTotal: "1000000",
      reservationDiscount: "0",
      vatAmount: "120000",
      miscellaneousFee: "0",
    },
    schedule: [
      { label: "Reservation", amount: "112000" },
      { label: "Balance", amount: "1008000" },
    ],
  });
  expect(fields.has_vat).toBe("yes");
  expect((fields.schedule as ScheduleLine[]).map(({ net, vat }) => [net, vat])).toEqual([
    ["100,000.00", "12,000.00"],
    ["900,000.00", "108,000.00"],
  ]);
  expect(fields).toMatchObject({
    schedule_net_total: "1,000,000.00",
    schedule_vat_total: "120,000.00",
  });
  expect(ctsFields({ ...input, bill: { ...input.bill, vatAmount: "0" } }).has_vat).toBe("");
});

it("adds the miscellaneous fee to the monthly payments, not the Balance, with the totals", () => {
  const fields = ctsFields({
    ...input,
    bill: { ...input.bill, vatAmount: "0", miscellaneousFee: "1000.01" },
    schedule: [
      { label: "Reservation", amount: "20000", dueOn: "2026-12-04" },
      { label: "Month 1", amount: "30000", dueOn: "2027-01-04" },
      { label: "Balance", amount: "1070000", dueOn: "2027-02-04" },
    ],
  });
  expect(fields.schedule).toEqual([
    {
      label: "Deposit",
      due: "December 4, 2026",
      amount: "20,000.00",
      net: "20,000.00",
      vat: "",
      misc: "",
      total: "20,000.00",
    },
    {
      label: "Month 1",
      due: "January 4, 2027",
      amount: "30,000.00",
      net: "30,000.00",
      vat: "",
      misc: "1,000.01",
      total: "31,000.01",
    },
    {
      label: "Balance",
      due: "February 4, 2027",
      amount: "1,070,000.00",
      net: "1,070,000.00",
      vat: "",
      misc: "",
      total: "1,070,000.00",
    },
  ]);
  expect(fields).toMatchObject({
    schedule_total: "1,120,000.00",
    schedule_misc_total: "1,000.01",
    schedule_grand_total: "1,121,000.01",
  });
});

it("states the terms as the Contract to Sell does: reservation, equity and loan balance", () => {
  // ₱1,800,000 with a ₱126,000 miscellaneous fee paid within 30 monthly payments of ₱8,500.
  const months = Array.from({ length: 30 }, (_, index) => ({
    label: `Month ${index + 1}`,
    amount: "12700",
    dueOn: `${2027 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-07`,
  }));
  const result = forLine({
    lines: [{ unitPrice: "1800000", vatRate: "0", miscellaneousFee: "126000", chosen: true }],
    reservationDiscount: "0",
    schedule: [
      { label: "Reservation", amount: "15000", dueOn: "2026-12-07" },
      ...months,
      { label: "Balance", amount: "1530000", dueOn: "2029-07-07" },
    ],
  });
  const fields = ctsFields({ ...input, ...result, tower: "Tower 1", unitPrice: "1800000" });
  expect(fields).toMatchObject({
    reservation: "15,000.00",
    reservation_date: "December 7, 2026",
    months: "30",
    first_installment: "8,500.00",
    equity: "255,000.00",
    first_due: "January 7, 2027",
    last_due: "June 7, 2029",
    loan_balance: "1,530,000.00",
    loan_balance_words: "ONE MILLION FIVE HUNDRED THIRTY THOUSAND",
    tower: "Tower 1",
    unit_price: "1,800,000.00",
  });
});

it("keeps ₱0 monthly payments that carry only the MCC, as the computation sheet shows them", () => {
  // ₱1,000,000, ₱50,000 MCC paid over two months with no price part, the price in the Balance.
  const result = forLine({
    lines: [{ unitPrice: "1000000", vatRate: "0", miscellaneousFee: "50000", chosen: true }],
    reservationDiscount: "0",
    schedule: [
      { label: "Reservation", amount: "20000", dueOn: "2027-01-05" },
      { label: "Month 1", amount: "25000", dueOn: "2027-02-05" },
      { label: "Month 2", amount: "25000", dueOn: "2027-03-05" },
      { label: "Balance", amount: "980000", dueOn: "2027-04-05" },
    ],
  });
  const fields = ctsFields({ ...input, ...result });
  expect(
    (fields.schedule as ScheduleLine[]).map((row) => [row.label, row.amount, row.misc, row.total]),
  ).toEqual([
    ["Deposit", "20,000.00", "", "20,000.00"],
    ["Month 1", "0.00", "25,000.00", "25,000.00"],
    ["Month 2", "0.00", "25,000.00", "25,000.00"],
    ["Balance", "980,000.00", "", "980,000.00"],
  ]);
  expect(fields).toMatchObject({
    loan_balance: "980,000.00",
    schedule_grand_total: "1,050,000.00",
  });
});

it("takes the bill's discount share for the last line, to the centavo", () => {
  // ₱0.07 shared over three equal lines: the bill gives the last one the leftover ₱0.03.
  const line = { unitPrice: "100000", vatRate: "0", miscellaneousFee: "0" };
  const result = forLine({
    lines: [
      { ...line, chosen: false },
      { ...line, chosen: false },
      { ...line, chosen: true },
    ],
    reservationDiscount: "0.07",
    schedule: [{ label: "Balance", amount: "99999.97" }],
  });
  expect(result.bill.reservationDiscount).toBe("0.03");
});
