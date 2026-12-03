import { expect, it } from "vitest";

import { ID_CARD_RATIO, idFrame } from "./id-frame";

it("frames a landscape picture by its height, centred", () => {
  const frame = idFrame(1920, 1080);
  expect(frame.height).toBe(Math.round(1080 * 0.84));
  expect(frame.width / frame.height).toBeCloseTo(ID_CARD_RATIO, 2);
  expect(frame.x * 2 + frame.width).toBeCloseTo(1920, -1);
  expect(frame.y * 2 + frame.height).toBeCloseTo(1080, -1);
});

it("frames a portrait phone picture by its width and stays inside it", () => {
  const frame = idFrame(1080, 1920);
  expect(frame.width).toBe(Math.round(1080 * 0.84));
  expect(frame.width / frame.height).toBeCloseTo(ID_CARD_RATIO, 2);
  expect(frame.x).toBeGreaterThanOrEqual(0);
  expect(frame.y + frame.height).toBeLessThanOrEqual(1920);
});
