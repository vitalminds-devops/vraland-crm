"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  VRA_BAR_SIDE,
  VRA_BAR_WIDTH,
  VRA_BARS,
  VRA_COLORS,
  VRA_MARK_CENTER,
  VRA_MARK_SIZE,
} from "@/components/common/vra-mark-bars";
import type { FloorLayout, UnitDesign } from "../lib/floor-layout";
import { FloorLayoutView, type LayoutUnit } from "./floor-layout-view";
import { sceneSnapshots } from "./floor-scene-kit";

/** Pixels per metre in the saved image. */
const SCALE = 60;
/** Header height at a 1600 px wide image; it scales with the image. */
const HEADER = 96;
/** The widest 3D snapshot, in pixels: sharp labels without a huge file. */
const MAX_VIEW_WIDTH = 4096;
const INK = "#1f2937";
const MUTED = "#6b7280";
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

/** Saves the 3D floor view as it is on screen, labels and parking included, at up to 3× sharpness. */
export async function exportFloorView(view: HTMLCanvasElement, label: string) {
  const ratio = Math.min(3, MAX_VIEW_WIDTH / Math.max(1, view.clientWidth));
  const image = sceneSnapshots.get(view)?.(ratio) ?? view;
  await savePng(image, image.width, image.height, label);
}

/** The VRA Land mark, `size` px square, with its top-left corner at (x, y). */
function drawMark(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  context.save();
  context.translate(x, y);
  context.scale(size / VRA_MARK_SIZE, size / VRA_MARK_SIZE);
  context.translate(VRA_MARK_SIZE / 2 - VRA_MARK_CENTER.x, VRA_MARK_SIZE / 2 - VRA_MARK_CENTER.y);
  for (const bar of VRA_BARS) {
    context.save();
    context.translate(bar.x, bar.y);
    context.rotate(((bar.direction === "\\" ? 45 : -45) * Math.PI) / 180);
    const left = -bar.length / 2;
    const top = -VRA_BAR_WIDTH / 2;
    context.fillStyle = VRA_COLORS[bar.tone].side;
    context.fillRect(left, top, bar.length, VRA_BAR_WIDTH);
    context.fillStyle = VRA_COLORS[bar.tone].top;
    context.fillRect(left, top, bar.length, VRA_BAR_WIDTH - VRA_BAR_SIDE);
    context.restore();
  }
  context.restore();
}

/**
 * The image under a white header, the logo and the floor's name on the left and the day it was
 * saved on the right, saved as `<label>.png`.
 */
async function savePng(image: CanvasImageSource, width: number, height: number, label: string) {
  const font = getComputedStyle(document.body).fontFamily;
  const unit = Math.max(1, width / 1600);
  const header = Math.round(HEADER * unit);
  const pad = 32 * unit;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height + header;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, canvas.height);
  context.textBaseline = "middle";
  const middle = header / 2;

  const mark = 52 * unit;
  drawMark(context, pad, middle - mark / 2, mark);
  let x = pad + mark + 12 * unit;
  context.fillStyle = VRA_COLORS.violet.top;
  context.font = `800 ${26 * unit}px ${font}`;
  context.fillText("VRA", x, middle);
  x += context.measureText("VRA ").width;
  context.font = `400 ${26 * unit}px ${font}`;
  context.fillText("LAND", x, middle);
  x += context.measureText("LAND").width + 24 * unit;

  context.fillStyle = "#e5e7eb";
  context.fillRect(x, middle - 24 * unit, 2 * unit, 48 * unit);
  x += 24 * unit;
  context.fillStyle = INK;
  context.font = `700 ${30 * unit}px ${font}`;
  context.fillText(label, x, middle);

  context.fillStyle = MUTED;
  context.font = `500 ${20 * unit}px ${font}`;
  context.textAlign = "right";
  context.fillText(`As of ${savedOn.format(new Date())}`, width - pad, middle);
  context.textAlign = "left";

  context.fillStyle = "#e5e7eb";
  context.fillRect(0, header - 2 * unit, width, 2 * unit);
  context.drawImage(image, 0, header);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("The image could not be made.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(png);
  link.download = `${label}.png`.replace(/[\\/:*?"<>|]+/g, " ");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const savedOn = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "Asia/Manila" });
