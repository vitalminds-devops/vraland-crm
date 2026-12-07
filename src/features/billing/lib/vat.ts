/** A bill line's VAT in pesos: its rate (a percent) of the unit price, to the centavo. */
export const lineVat = (unitPrice: number | string, vatRate: number | string | null | undefined) =>
  Math.round(Number(unitPrice) * (Number(vatRate) || 0)) / 100;

/** The VAT rates a bill's lines carry, as "12%" or "1%, 2%"; empty when none has VAT. */
export const vatRates = (lines: readonly { vatRate?: number | string | null }[]) =>
  [...new Set(lines.map((line) => Number(line.vatRate) || 0).filter(Boolean))]
    .map((rate) => `${rate}%`)
    .join(", ");

/** Units priced from this (₱3.6M) are VAT-able by default; below it they are VAT-exempt. */
export const VAT_THRESHOLD = 3_600_000;

/**
 * The VAT rate a bill line starts with, as a percent: 12 for parking and for a unit priced from
 * ₱3.6M, 0 for a unit below it. Staff can change it; it is only the default.
 */
export const defaultVatRate = (line: { unitPrice: number | string; parking?: boolean }) =>
  line.parking || Number(line.unitPrice) >= VAT_THRESHOLD ? "12" : "0";
