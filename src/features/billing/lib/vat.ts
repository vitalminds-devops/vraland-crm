/** A bill line's VAT in pesos: its rate (a percent) of the unit price, to the centavo. */
export const lineVat = (unitPrice: number | string, vatRate: number | string | null | undefined) =>
  Math.round(Number(unitPrice) * (Number(vatRate) || 0)) / 100;

/** The VAT rates a bill's lines carry, as "12%" or "1%, 2%"; empty when none has VAT. */
export const vatRates = (lines: readonly { vatRate?: number | string | null }[]) =>
  [...new Set(lines.map((line) => Number(line.vatRate) || 0).filter(Boolean))]
    .map((rate) => `${rate}%`)
    .join(", ");
