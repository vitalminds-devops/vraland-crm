import { csvCell } from "@/features/contacts/lib/contact-csv";

export type CsvCell = string | number | null | undefined;

/** A CSV download; cells are formula-guarded so a spreadsheet never runs them. */
export function csvResponse(rows: CsvCell[][], filename: string) {
  return csvTextResponse(
    rows.map((row) => row.map((cell) => csvCell(cell ?? "")).join(",")).join("\n"),
    filename,
  );
}

/**
 * A CSV file already written out. It starts with a byte-order mark so Excel reads it as UTF-8:
 * without one, "·", "–" and "₱" open as "Â·", "â€“" and "â‚±".
 */
export function csvTextResponse(body: string, filename: string) {
  return new Response(`﻿${body}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** "2,877,500.00": an amount with thousands commas and two decimals, as people read money. */
export function csvMoney(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount)
    ? amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : null;
}

/** A closing note when an export hit its row cap, so a cut-off file never passes as complete. */
export function limitNote(count: number, limit: number): CsvCell[][] {
  if (count < limit) return [];
  return [
    [],
    [
      `Only the first ${limit.toLocaleString("en-US")} rows were exported. Narrow the filters to export the rest.`,
    ],
  ];
}

const readableDate = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone });

/** "Dec 22, 2026": a date column (`yyyy-MM-dd`) as written, or an instant's Manila calendar day. */
export function csvDate(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return readableDate("Asia/Manila").format(value);
  const day = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(day.getTime()) ? value : readableDate("UTC").format(day);
}

/** "45%" (or "3.5%"): a percentage stored as a number of percent. */
export function csvPercent(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const percent = Number(value);
  return Number.isFinite(percent) ? `${percent}%` : null;
}
