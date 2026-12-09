/**
 * The payment an AR becomes on its opportunity's bill: on the line for one of the AR's units, else
 * the first line, with the bank, branch and the AR's notes kept in the payment's notes.
 */
export function receiptPayment(
  receipt: {
    amount: string;
    paidOn: string;
    method: string;
    classification: string;
    referenceNo: string | null;
    notes: string | null;
    unitIds: readonly string[];
    fields: Record<string, string>;
  },
  billId: string,
  lines: readonly { id: string; unitId: string | null; houseImprovement?: boolean }[],
) {
  // The reservation is for the unit, so never its House improvement line.
  const own = lines.filter((item) => !item.houseImprovement);
  const line = own.find((item) => item.unitId && receipt.unitIds.includes(item.unitId)) ?? own[0];
  return {
    billId,
    billItemId: line?.id,
    amount: receipt.amount,
    paidOn: receipt.paidOn,
    method: receipt.method,
    classification: receipt.classification,
    referenceNo: receipt.referenceNo ?? "",
    notes: ["From AR", receipt.fields.bank, receipt.fields.branch, receipt.notes]
      .filter(Boolean)
      .join(" · "),
  };
}
