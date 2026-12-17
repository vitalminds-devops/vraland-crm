import { expect, it } from "vitest";
import { loiFields } from "./loi";

const receipt = {
  date: "December 9, 2026",
  buyer_name: "DELA CRUZ, JUAN",
  amount: "15,000.00",
  bank: "BDO Unibank",
  branch: "Calapan",
  payment_date: "December 8, 2026",
};
const units = [
  { type: "2BR", code: "412", floor: "4th" },
  { type: "2 BR", code: "413", floor: "4th" },
];

it("fills the letter from the buyer's AR and its units", () => {
  expect(loiFields({ method: "cash", referenceNo: null, receipt, units })).toMatchObject({
    date: "December 9, 2026",
    buyer_name: "DELA CRUZ, JUAN",
    unit_count: "2",
    two_br_mark: "★",
    three_br_mark: "",
    floor: "4th",
    unit_numbers: "412, 413",
    amount: "15,000.00",
    cash_mark: "★",
    check_mark: "",
    check_bank: "",
    check_number: "",
  });
});

it("fills the check details only for a check", () => {
  expect(loiFields({ method: "check", referenceNo: "CHK-88", receipt, units })).toMatchObject({
    check_mark: "★",
    cash_mark: "",
    check_bank: "BDO Unibank",
    check_branch: "Calapan",
    check_number: "CHK-88",
    check_date: "December 8, 2026",
    check_amount: "15,000.00",
  });
});

it("leaves the unit lines empty when the AR had no units", () => {
  expect(loiFields({ method: "online", referenceNo: null, receipt, units: [] })).toMatchObject({
    unit_count: "",
    two_br_mark: "",
    floor: "",
    unit_numbers: "",
    cash_mark: "",
    check_mark: "",
  });
});

it("names the parking slot as the unit when the reservation is for parking alone", () => {
  expect(
    loiFields({
      method: "cash",
      referenceNo: null,
      receipt: { ...receipt, parking: "L1-05" },
      units: [],
    }).unit_numbers,
  ).toBe("Parking L1-05");
});
