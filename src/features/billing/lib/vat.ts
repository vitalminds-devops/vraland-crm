/** A bill line's VAT in pesos: its rate (a percent) of the unit price, to the centavo. */
export const lineVat = (unitPrice: number | string, vatRate: number | string | null | undefined) =>
  Math.round(Number(unitPrice) * (Number(vatRate) || 0)) / 100;
