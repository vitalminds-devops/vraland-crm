import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { VraMark } from "./vra-mark";
import { VRA_BARS } from "./vra-mark-bars";

it("draws every woven bar with its top face and darker side", () => {
  const html = renderToStaticMarkup(createElement(VraMark, { title: "VRA Land Inc." }));
  expect(VRA_BARS).toHaveLength(8);
  expect(html.match(/<rect /g)).toHaveLength(16);
  expect(html.match(/rotate\(45 /g)).toHaveLength(4);
  expect(html.match(/rotate\(-45 /g)).toHaveLength(4);
  expect(html).toContain('role="img"');
  expect(html).toContain('aria-label="VRA Land Inc."');
});

it("stays out of the accessibility tree when the name is shown beside it", () => {
  const html = renderToStaticMarkup(createElement(VraMark));
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toContain('role="img"');
});

it("keeps its light colours on paper, even in dark mode", () => {
  const html = renderToStaticMarkup(createElement(VraMark, { paper: true }));
  expect(html).toContain("fill-[#46328A]");
  expect(html).not.toContain("dark:");
});
