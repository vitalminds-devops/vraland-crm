import { expect, it } from "vitest";
import { quotedTerms, unitsReservationFee } from "./quoted-terms";

it("splits the quoted price, reservation fee and monthly amortization into units, parking and total", () => {
  expect(
    quotedTerms({
      amount: "12100500",
      parkingAmount: "100500",
      reservationFee: "70000",
      parkingReservationFee: "10000",
      monthlyAmortization: "26500",
      parkingMonthlyAmortization: "1500",
    }),
  ).toEqual({
    hasParking: true,
    rows: [
      {
        label: "Units",
        price: "12000000.00",
        reservationFee: "60000.00",
        monthlyAmortization: "25000.00",
      },
      {
        label: "Parking",
        price: "100500.00",
        reservationFee: "10000.00",
        monthlyAmortization: "1500.00",
      },
      {
        label: "Total",
        price: "12100500.00",
        reservationFee: "70000.00",
        monthlyAmortization: "26500.00",
      },
    ],
  });
});

it("shows only units when there is no parking, and no fee when none was set", () => {
  expect(
    quotedTerms({
      amount: "3000000",
      parkingAmount: null,
      reservationFee: null,
      parkingReservationFee: null,
      monthlyAmortization: "18000",
      parkingMonthlyAmortization: null,
    }),
  ).toEqual({
    hasParking: false,
    rows: [
      {
        label: "Units",
        price: "3000000.00",
        reservationFee: null,
        monthlyAmortization: "18000.00",
      },
    ],
  });
});

it("shows no units fee when only parking sets one", () => {
  const { rows } = quotedTerms({
    amount: "5500000",
    parkingAmount: "500000",
    reservationFee: "10000",
    parkingReservationFee: "10000",
    monthlyAmortization: null,
    parkingMonthlyAmortization: null,
  });
  expect(rows[0]).toMatchObject({ label: "Units", reservationFee: null });
  expect(rows[1]).toMatchObject({ label: "Parking", reservationFee: "10000.00" });
});

it("leaves the units' fee empty when parking takes all of it", () => {
  expect(unitsReservationFee("30000", "10000")).toBe("20000.00");
  expect(unitsReservationFee("10000", "10000")).toBeNull();
  expect(unitsReservationFee(null, "10000")).toBeNull();
  expect(unitsReservationFee("20000", null)).toBe("20000.00");
});

it("shows no units price when only parking was sold", () => {
  const { rows } = quotedTerms({
    amount: "350000",
    parkingAmount: "350000",
    reservationFee: "5000",
    parkingReservationFee: "5000",
    monthlyAmortization: null,
    parkingMonthlyAmortization: null,
  });
  expect(rows[0]).toEqual({
    label: "Units",
    price: null,
    reservationFee: null,
    monthlyAmortization: null,
  });
  expect(rows[2]).toMatchObject({ label: "Total", price: "350000.00" });
});

it("adds a House improvement row and counts it in the total", () => {
  const { rows } = quotedTerms({
    amount: "2150000",
    parkingAmount: "350000",
    reservationFee: "20000",
    parkingReservationFee: "5000",
    monthlyAmortization: "12793.33",
    parkingMonthlyAmortization: "1793.33",
    houseImprovement: { price: 500000, reservationFee: 5000, monthlyAmortization: 16500 },
  });
  expect(rows.map((row) => row.label)).toEqual(["Units", "Parking", "House improvement", "Total"]);
  expect(rows[2]).toMatchObject({
    price: "500000.00",
    reservationFee: "5000.00",
    monthlyAmortization: "16500.00",
  });
  expect(rows[3]).toMatchObject({
    price: "2650000.00",
    reservationFee: "25000.00",
    monthlyAmortization: "29293.33",
  });
});

it("shows a total with House improvement even without parking", () => {
  const { rows } = quotedTerms({
    amount: "1800000",
    parkingAmount: null,
    reservationFee: "15000",
    parkingReservationFee: null,
    monthlyAmortization: "11000",
    parkingMonthlyAmortization: null,
    houseImprovement: { price: 500000, reservationFee: 0, monthlyAmortization: 0 },
  });
  expect(rows.map((row) => row.label)).toEqual(["Units", "House improvement", "Total"]);
  expect(rows[2].price).toBe("2300000.00");
});

it("keeps Units apart from a House improvement already quoted in the total", () => {
  const { rows } = quotedTerms({
    amount: "2650000",
    parkingAmount: "350000",
    houseImprovementAmount: "500000",
    reservationFee: "20000",
    parkingReservationFee: "5000",
    monthlyAmortization: "12793.33",
    parkingMonthlyAmortization: "1793.33",
    houseImprovement: { price: 500000, reservationFee: 5000, monthlyAmortization: 9166.67 },
  });
  expect(rows.map((row) => [row.label, row.price])).toEqual([
    ["Units", "1800000.00"],
    ["Parking", "350000.00"],
    ["House improvement", "500000.00"],
    ["Total", "2650000.00"],
  ]);
});
