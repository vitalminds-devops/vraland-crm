"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { FloorLayout, UnitDesign } from "../lib/floor-layout";
import { FloorLayoutView, type LayoutUnit } from "./floor-layout-view";

/** Pixels per metre in the saved image. */
const SCALE = 60;
const HEADER = 72;
const PLAN_SELECTOR = 'svg[role="group"]';
// The plan is drawn with Tailwind classes; an SVG drawn as an image has no stylesheet, so these are copied inline.
const PAINT = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-opacity",
  "stroke-width",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "letter-spacing",
  "text-transform",
  "text-anchor",
  "dominant-baseline",
  "display",
  "visibility",
] as const;

function inlinePaint(source: SVGSVGElement) {
  const copy = source.cloneNode(true) as SVGSVGElement;
  const from = [source, ...source.querySelectorAll("*")];
  const to = [copy, ...copy.querySelectorAll("*")];
  from.forEach((element, index) => {
    const computed = getComputedStyle(element);
    const target = to[index] as SVGElement;
    target.removeAttribute("class");
    target.setAttribute(
      "style",
      PAINT.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(";"),
    );
  });
  return copy;
}

/** Draws a floor's plan as it shows in the app (units tinted by status, with identifiers) and saves it as a PNG. */
export async function exportFloorPlan(input: {
  layout: FloorLayout;
  label: string;
  units: LayoutUnit[];
  designs: ReadonlyMap<string, UnitDesign>;
}) {
  // Rendered off screen so the page's styles resolve, then copied with its paint inline.
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;width:1200px";
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() =>
      root.render(
        <FloorLayoutView
          layout={input.layout}
          label={input.label}
          units={input.units}
          designs={input.designs}
          selectedUnitId={null}
          onSelect={() => {}}
        />,
      ),
    );
    // The plan itself, not the first icon (the zoom buttons' come before it).
    const svg = host.querySelector<SVGSVGElement>(PLAN_SELECTOR);
    if (!svg) throw new Error("The floor plan did not render.");
    const [, , vw, vh] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    const width = Math.round(vw * SCALE);
    const height = Math.round(vh * SCALE);
    const copy = inlinePaint(svg);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", String(width));
    copy.setAttribute("height", String(height));
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }),
    );
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      await savePng(image, width, height, input.label);
    } finally {
      URL.revokeObjectURL(url);
    }
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Saves the 3D floor view as it is on screen, labels and parking included. */
export async function exportFloorView(view: HTMLCanvasElement, label: string) {
  await savePng(view, view.width, view.height, label);
}

/** The image under a header with the floor's name, saved as `<label>.png`. */
async function savePng(image: CanvasImageSource, width: number, height: number, label: string) {
  const page = getComputedStyle(document.body);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height + HEADER;
  const context = canvas.getContext("2d")!;
  context.fillStyle = page.backgroundColor;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = page.color;
  context.font = `600 28px ${page.fontFamily}`;
  context.textBaseline = "middle";
  context.fillText(label, 24, HEADER / 2);
  context.drawImage(image, 0, HEADER);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("The image could not be made.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(png);
  link.download = `${label}.png`.replace(/[\\/:*?"<>|]+/g, " ");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
