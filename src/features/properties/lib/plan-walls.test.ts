import { expect, it } from "vitest";
import type { UnitDesign } from "./floor-layout";
import { planWalls } from "./plan-walls";

const room = (
  id: string,
  kind: UnitDesign["rooms"][number]["kind"],
  x: number,
  y: number,
  w: number,
  h: number,
) => ({
  id,
  kind,
  x,
  y,
  w,
  h,
  rotation: 0 as const,
});
// Living on the left, a bedroom and a bathroom on the right, the front along the bottom.
const unit: UnitDesign = {
  width: 7,
  depth: 4,
  rooms: [
    room("living", "living", 0, 0, 4, 4),
    room("bed", "bedroom", 4, 0, 3, 2.5),
    room("bath", "bathroom", 4, 2.5, 3, 1.5),
  ],
};
const along = (walls: ReturnType<typeof planWalls>, across: boolean, at: number) =>
  walls
    .filter((wall) => wall.across === across && Math.abs(wall.at - at) < 0.01 && !wall.outer)
    .map((wall) => [Number(wall.from.toFixed(2)), Number(wall.to.toFixed(2))]);

it("gives every enclosed room a door onto the living room and keeps the wall between them", () => {
  const walls = planWalls(unit);
  // The bedroom's wall to the living room, with a 0.9 m door in its middle.
  expect(along(walls, false, 4)).toEqual([
    [0, 0.8],
    [1.7, 2.5],
    [2.5, 2.8],
    [3.7, 4],
  ]);
  // Bedroom and bathroom each have a door already: the wall between them stays whole.
  expect(along(walls, true, 2.5)).toEqual([[4, 7]]);
});

it("cuts the entrance in the front wall at the living room", () => {
  const front = planWalls(unit).filter((wall) => wall.outer && wall.across && wall.at === 4);
  expect(front.map((wall) => [wall.from, wall.to])).toEqual([
    [0, 1.55],
    [2.45, 7],
  ]);
});

it("uses a door placed on the plan instead of adding one", () => {
  const withDoor: UnitDesign = {
    ...unit,
    rooms: [...unit.rooms, { ...room("door", "door", 3.9, 0.3, 0.2, 0.9) }],
  };
  expect(along(planWalls(withDoor), false, 4).slice(0, 2)).toEqual([
    [0, 0.3],
    [1.2, 2.5],
  ]);
});

it("leaves living, dining and kitchen open to each other", () => {
  const open: UnitDesign = {
    width: 6,
    depth: 3,
    rooms: [room("living", "living", 0, 0, 3, 3), room("kitchen", "kitchen", 3, 0, 3, 3)],
  };
  expect(along(planWalls(open), false, 3)).toEqual([]);
});
