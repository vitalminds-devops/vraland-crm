import PizZip from "pizzip";

type ScheduleRow = Record<string, string>;

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Column widths in twips (6.5in in all): No., payment, due date, amount, MCC, total, status.
// 11 pt text that never wraps: the payment fits "Monthly Downpayment", the date "21-Nov-26",
// and the money columns "4,592,000.00" in bold.
const widths = [400, 2200, 1160, 1650, 1250, 1650, 1050];
// No. centred, payment left, the date and the money right, the status centred.
const align = ["center", "left", "right", "right", "right", "right", "center"] as const;

/** `strike` lines through a paid payment. */
type RowStyle = { bold?: boolean; fill?: string; line?: "top" | "bottom"; strike?: boolean };

/**
 * A cell's text that can't wrap even where Word's no-wrap is ignored: spaces become non-breaking
 * and each hyphen a non-breaking one, so "23-Dec-26" and "Monthly Downpayment" stay on one line.
 */
export const unbroken = (text: string) =>
  // A lone "-" (no MCC) has nothing to hold together.
  (text === "-" ? [text] : text.replace(/ /g, "\u00a0").split("-"))
    .map((part) => `<w:t xml:space="preserve">${escape(part)}</w:t>`)
    .join("<w:noBreakHyphen/>");

const cell = (text: string, index: number, { bold, fill, line, strike }: RowStyle) =>
  `<w:tc><w:tcPr><w:tcW w:w="${widths[index]}" w:type="dxa"/>${
    line
      ? `<w:tcBorders><w:${line} w:val="single" w:sz="6" w:space="0" w:color="7F7F7F"/></w:tcBorders>`
      : ""
  }${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}<w:noWrap/><w:tcMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="10" w:after="10" w:line="228" w:lineRule="auto"/><w:jc w:val="${
    align[index]
  }"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${
    bold ? "<w:b/>" : ""
  }${strike ? "<w:strike/>" : ""}<w:sz w:val="22"/></w:rPr>${unbroken(text)}</w:r></w:p></w:tc>`;

const tableRow = (cells: readonly string[], style: RowStyle = {}) =>
  `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cells
    .map((text, index) => cell(text, index, style))
    .join("")}</w:tr>`;

/** A paragraph with no text in it: the template's blank lines. */
const blankParagraph = /<w:p(?:\s[^>]*)?>(?:(?!<w:t[ >])(?!<\/w:p>)[\s\S])*<\/w:p>|<w:p\/>/y;

/**
 * The blank lines between the buyer's signature line and their printed name, cut to two so the
 * name sits close below, with room left to sign.
 */
function tightenSignature(xml: string) {
  const end = xml.indexOf("</w:p>");
  if (end === -1) return xml;
  let at = end + "</w:p>".length;
  const blanks: string[] = [];
  for (;;) {
    blankParagraph.lastIndex = at;
    const match = blankParagraph.exec(xml);
    if (!match) break;
    blanks.push(match[0]);
    at = blankParagraph.lastIndex;
  }
  return xml.slice(0, end + "</w:p>".length) + blanks.slice(0, 2).join("") + xml.slice(at);
}

/**
 * The signature block kept on one page: every paragraph keeps with the next and doesn't split, so
 * a long schedule moves the whole block over instead of leaving "Date Received" alone on page 2.
 * Stops at the page setup.
 */
export function keepTogether(xml: string) {
  const end = xml.lastIndexOf("<w:sectPr");
  const block = end === -1 ? xml : xml.slice(0, end);
  const kept = block
    .replace(/<w:keep(?:Next|Lines)(?:\s[^>]*)?\/>/g, "")
    // Word wants them right after the paragraph style, when there is one.
    .replace(/<w:pPr>(<w:pStyle[^>]*\/>)?/g, "<w:pPr>$1<w:keepNext/><w:keepLines/>")
    .replace(/<w:pPr\/>/g, "<w:pPr><w:keepNext/><w:keepLines/></w:pPr>")
    .replace(/<w:p(\s[^>]*)?>(?!<w:pPr)/g, "<w:p$1><w:pPr><w:keepNext/><w:keepLines/></w:pPr>");
  return end === -1 ? kept : kept + xml.slice(end);
}

/** Whether the template lays out the computation itself: a `{#schedule}` loop, tags removed. */
const hasOwnTable = (template: Uint8Array) =>
  (new PizZip(template).file("word/document.xml")?.asText() ?? "")
    .replace(/<[^>]+>/g, "")
    .includes("{#schedule}");

/**
 * Adds the computation table before the buyer's signature on a filled AR whose template has no `{#schedule}` loop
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
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const body = `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${widths
    .map((width) => `<w:gridCol w:w="${width}"/>`)
    .join("")}</w:tblGrid>${tableRow(
    [
      "",
      // The months show in the row numbers; a long heading would wrap.
      "PAYMENT",
      "DUE DATE",
      "AMOUNT",
      "MCC",
      "TOTAL",
      "STATUS",
    ],
    { bold: true, fill: "DBE8FB", line: "bottom" },
  )}${rows
    .map((row) =>
      tableRow(
        [row.no, row.label, row.due, row.amount, row.misc, row.total, row.status].map(text),
        { strike: row.status === "PAID" },
      ),
    )
    .join("")}${tableRow(
    [
      "",
      "REMAINING BALANCE",
      "",
      text(table.schedule_total),
      text(table.schedule_misc_total),
      text(table.schedule_grand_total),
      "",
    ],
    { bold: true, fill: "F2F2F2", line: "top" },
  )}</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="360"/></w:pPr></w:p>`;
  // Before the buyer's signature; without one, at the end before the page setup.
  const buyer = xml.search(/Buyer/i);
  const paragraph =
    buyer === -1 ? -1 : Math.max(xml.lastIndexOf("<w:p>", buyer), xml.lastIndexOf("<w:p ", buyer));
  const sectPr = xml.lastIndexOf("<w:sectPr");
  const at = paragraph !== -1 ? paragraph : sectPr !== -1 ? sectPr : xml.lastIndexOf("</w:body>");
  const rest = xml.slice(at);
  zip.file(
    "word/document.xml",
    xml.slice(0, at) + body + (paragraph !== -1 ? keepTogether(tightenSignature(rest)) : rest),
  );
  return zip.generate({ type: "uint8array" });
}
