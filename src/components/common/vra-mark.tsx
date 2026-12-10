import { cn } from "@/lib/utils/cn";
import {
  VRA_BAR_SIDE,
  VRA_BAR_WIDTH,
  VRA_BARS,
  VRA_MARK_CENTER,
  VRA_MARK_SIZE,
} from "./vra-mark-bars";

const half = VRA_MARK_SIZE / 2;
const viewBox = `${VRA_MARK_CENTER.x - half} ${VRA_MARK_CENTER.y - half} ${VRA_MARK_SIZE} ${VRA_MARK_SIZE}`;

/** Fills per tone. Dark mode lifts the violet so the mark reads on a dark sidebar. */
const fill = {
  violet: {
    top: "fill-[#46328A] dark:fill-[#8C76DC]",
    side: "fill-[#20184F] dark:fill-[#4E3A9A]",
  },
  terracotta: {
    top: "fill-[#D88968] dark:fill-[#E39878]",
    side: "fill-[#A05642] dark:fill-[#B5654D]",
  },
};

/**
 * The VRA Land woven mark, without the lettering, drawn from the logo's own bar geometry so it
 * stays sharp at any size. Pass `title` when it stands alone; leave it out beside the name.
 */
export function VraMark({
  className,
  title,
  paper = false,
}: {
  className?: string;
  title?: string;
  /** On a white page (a printed sheet) the mark keeps its light-mode colours in dark mode too. */
  paper?: boolean;
}) {
  const tone = (classes: string) => (paper ? classes.split(" ")[0] : classes);
  return (
    <svg
      viewBox={viewBox}
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {VRA_BARS.map((bar, index) => {
        const x = bar.x - bar.length / 2;
        const y = bar.y - VRA_BAR_WIDTH / 2;
        const transform = `rotate(${bar.direction === "\\" ? 45 : -45} ${bar.x} ${bar.y})`;
        return (
          <g key={index} transform={transform}>
            <rect
              x={x}
              y={y}
              width={bar.length}
              height={VRA_BAR_WIDTH}
              className={tone(fill[bar.tone].side)}
            />
            <rect
              x={x}
              y={y}
              width={bar.length}
              height={VRA_BAR_WIDTH - VRA_BAR_SIDE}
              className={tone(fill[bar.tone].top)}
            />
          </g>
        );
      })}
    </svg>
  );
}
