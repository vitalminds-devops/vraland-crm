import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { roomKinds, roomSizes } from "../lib/floor-layout";
import { RoomArt } from "./layout-art";

it.each(roomKinds)("draws the %s palette element", (kind) => {
  const [w, h] = roomSizes[kind];
  const html = renderToStaticMarkup(
    createElement("svg", {}, createElement(RoomArt, { kind, w, h })),
  );
  expect(html).toContain(kind === "door" ? "<path" : "<rect");
  expect(html).not.toMatch(/NaN|undefined/);
});
