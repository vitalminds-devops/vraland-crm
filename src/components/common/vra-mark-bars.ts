/**
 * The VRA Land mark: eight woven bars, measured from the master logo (public/images/vra_logo.png,
 * read at 1955 px wide). Each bar is a rectangle turned 45°: "\" runs down to the right, "/" up to
 * the right. Its darker strip is the bar's side, always on the lower long edge.
 */
export type VraBar = {
  /** Centre, in logo pixels (y down). */
  x: number;
  y: number;
  length: number;
  direction: "\\" | "/";
  tone: "violet" | "terracotta";
};

export const VRA_BAR_WIDTH = 182;
/** The darker side strip, across the bar. */
export const VRA_BAR_SIDE = 35;
/** The mark's centre and size in logo pixels, for laying it out. */
export const VRA_MARK_CENTER = { x: 977.5, y: 753.5 };
export const VRA_MARK_SIZE = 1600;

export const VRA_BARS: readonly VraBar[] = [
  { x: 920, y: 355.5, length: 823, direction: "\\", tone: "terracotta" },
  { x: 1198.5, y: 192.25, length: 361, direction: "/", tone: "violet" },
  { x: 429.25, y: 519.25, length: 360, direction: "\\", tone: "violet" },
  { x: 579.75, y: 811.25, length: 861, direction: "/", tone: "violet" },
  { x: 1362.25, y: 683.25, length: 824, direction: "/", tone: "terracotta" },
  { x: 1048, y: 1138.5, length: 861, direction: "\\", tone: "violet" },
  { x: 1539.5, y: 974.75, length: 397, direction: "\\", tone: "terracotta" },
  { x: 743.25, y: 1302.5, length: 397, direction: "/", tone: "terracotta" },
];

/** The logo's own colours: the top face, and its side. */
export const VRA_COLORS = {
  violet: { top: "#46328A", side: "#20184F" },
  terracotta: { top: "#D88968", side: "#A05642" },
} as const;
