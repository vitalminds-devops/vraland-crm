import { expect, it } from "vitest";
import { sheetSelection } from "./sheet-selection";

const sections = [{ id: "a" }, { id: "hi" }, { id: "b" }, { id: "p" }];
const lines = [
  { id: "a", unitId: "u1" },
  { id: "hi", unitId: "u1", houseImprovement: true },
  { id: "b", unitId: "u2" },
  { id: "p", parking: true },
];

it("merges any lines picked, in the bill's order, and drops unknown ones", () => {
  expect(sheetSelection(sections, lines, ["p", "a", "x", "b"])).toEqual(["a", "b", "p"]);
  expect(sheetSelection(sections, lines, "b")).toEqual(["b"]);
});

it("opens a unit with its House improvement merged when nothing is picked", () => {
  expect(sheetSelection(sections, lines, undefined)).toEqual(["a", "hi"]);
  expect(sheetSelection(sections, lines, ["x"])).toEqual(["a", "hi"]);
});

it("falls back to the first line, and keeps old merge links working", () => {
  expect(sheetSelection([{ id: "b" }, { id: "p" }], lines, undefined)).toEqual(["b"]);
  expect(sheetSelection(sections, lines, "merge:a")).toEqual(["a", "hi"]);
  expect(sheetSelection([], lines, "a")).toEqual([]);
});
