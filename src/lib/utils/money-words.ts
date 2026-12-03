const ONES = [
  "",
  "ONE",
  "TWO",
  "THREE",
  "FOUR",
  "FIVE",
  "SIX",
  "SEVEN",
  "EIGHT",
  "NINE",
  "TEN",
  "ELEVEN",
  "TWELVE",
  "THIRTEEN",
  "FOURTEEN",
  "FIFTEEN",
  "SIXTEEN",
  "SEVENTEEN",
  "EIGHTEEN",
  "NINETEEN",
];
const TENS = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY"];
const SCALES = ["", "THOUSAND", "MILLION", "BILLION", "TRILLION"];

function belowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const tens =
    rest < 20
      ? ONES[rest]
      : [TENS[Math.floor(rest / 10)], ONES[rest % 10]].filter(Boolean).join("-");
  return [hundreds ? `${ONES[hundreds]} HUNDRED` : "", tens].filter(Boolean).join(" ");
}

/** A whole number in capital words, as contracts write it: 1,250 → "ONE THOUSAND TWO HUNDRED FIFTY". */
export function numberInWords(value: number): string {
  let n = Math.floor(Math.abs(value));
  if (n === 0) return "ZERO";
  const parts: string[] = [];
  for (let scale = 0; n > 0; scale++, n = Math.floor(n / 1000)) {
    const chunk = n % 1000;
    if (chunk) parts.unshift([belowThousand(chunk), SCALES[scale]].filter(Boolean).join(" "));
  }
  return parts.join(" ");
}

/** An amount in words with its centavos as a fraction: "1500.5" → "ONE THOUSAND FIVE HUNDRED AND 50/100". */
export function amountInWords(value: number | string): string {
  const cents = Math.round(Number(value) * 100);
  const words = numberInWords(Math.floor(cents / 100));
  return cents % 100 ? `${words} AND ${String(cents % 100).padStart(2, "0")}/100` : words;
}
