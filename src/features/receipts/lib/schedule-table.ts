import PizZip from "pizzip";

type ScheduleRow = Record<string, string>;

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Column widths in twips (about 6.5in in all): No., payment, due date, amount, MCC, total.
const widths = [500, 3300, 1300, 1500, 900, 1600];
const right = [false, false, true, true, true, true];

const cell = (text: string, index: number, bold = false, fill?: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${widths[index]}" w:type="dxa"/>${
    fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""
  }</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20"/>${
    right[index] ? '<w:jc w:val="right"/>' : ""
  }</w:pPr><w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${escape(
    text,
  )}</w:t></w:r></w:p></w:tc>`;

const tableRow = (cells: readonly string[], bold = false, fill?: string) =>
  `<w:tr>${cells.map((text, index) => cell(text, index, bold, fill)).join("")}</w:tr>`;

/** Whether the template lays out the computation itself: a `{#schedule}` loop, tags removed. */
const hasOwnTable = (template: Uint8Array) =>
  (new PizZip(template).file("word/document.xml")?.asText() ?? "")
    .replace(/<[^>]+>/g, "")
    .includes("{#schedule}");

/**
 * Adds the computation table at the end of a filled AR whose template has no `{#schedule}` loop
 * of its own, so every AR shows the payment schedule as the computation sheet lays it out.
 */
export function appendScheduleTable(
  docx: Uint8Array,
  template: Uint8Array,
  table: {
    schedule?: readonly ScheduleRow[] | string;
    schedule_months?: readonly ScheduleRow[] | string;
    schedule_total?: readonly ScheduleRow[] | string;
    schedule_misc_total?: readonly ScheduleRow[] | string;
    schedule_grand_total?: readonly ScheduleRow[] | string;
  },
): Uint8Array {
  const rows = Array.isArray(table.schedule) ? table.schedule : [];
  if (!rows.length || hasOwnTable(template)) return docx;
  const zip = new PizZip(docx);
  const xml = zip.file("word/document.xml")?.asText();
  if (!xml) return docx;
  const months = typeof table.schedule_months === "string" ? table.schedule_months : "";
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const heading = `<w:p><w:pPr><w:spacing w:before="240" w:after="80"/><w:jc w:val="center"/><w:shd w:val="clear" w:color="auto" w:fill="DBE8FB"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr><w:t>PAYMENT SCHEDULE</w:t></w:r></w:p>`;
  const body = `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths
    .map((width) => `<w:gridCol w:w="${width}"/>`)
    .join("")}</w:tblGrid>${tableRow(
    ["", months ? `${months} MONTHS DOWNPAYMENT` : "PAYMENT", "DUE DATE", "AMOUNT", "MCC", "TOTAL"],
    true,
  )}${rows
    .map((row) => tableRow([row.no, row.label, row.due, row.amount, row.misc, row.total].map(text)))
    .join("")}${tableRow(
    [
      "",
      "TOTAL",
      "",
      text(table.schedule_total),
      text(table.schedule_misc_total),
      text(table.schedule_grand_total),
    ],
    true,
    "F2F2F2",
  )}</w:tbl><w:p/>`;
  // Before the final section properties, so the page setup stays last.
  const at = xml.lastIndexOf("<w:sectPr");
  const end = at === -1 ? xml.lastIndexOf("</w:body>") : at;
  zip.file("word/document.xml", xml.slice(0, end) + heading + body + xml.slice(end));
  return zip.generate({ type: "uint8array" });
}
