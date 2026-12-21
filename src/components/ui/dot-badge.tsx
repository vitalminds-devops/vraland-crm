import { type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type DotBadgeTone =
  "blue" | "brand" | "amber" | "orange" | "green" | "emerald" | "purple" | "gray" | "red";

// Solid tags with white text, as the bill's line tags: easy to tell apart at a glance.
const dotBadgeTones: Record<DotBadgeTone, { bg: string; text: string; dot: string }> = {
  blue: { bg: "bg-blue-600", text: "text-white", dot: "bg-white/80" },
  // The Properties unit colours: Available, Reserved and Sold out.
  brand: { bg: "bg-brand-4", text: "text-white", dot: "bg-white/80" },
  orange: { bg: "bg-orange-600", text: "text-white", dot: "bg-white/80" },
  emerald: { bg: "bg-emerald-600", text: "text-white", dot: "bg-white/80" },
  amber: { bg: "bg-amber-600", text: "text-white", dot: "bg-white/80" },
  green: { bg: "bg-green-600", text: "text-white", dot: "bg-white/80" },
  purple: { bg: "bg-purple-600", text: "text-white", dot: "bg-white/80" },
  gray: { bg: "bg-gray-500", text: "text-white", dot: "bg-white/80" },
  red: { bg: "bg-red-600", text: "text-white", dot: "bg-white/80" },
};

export function DotBadge({
  tone,
  children,
  className,
}: {
  tone: DotBadgeTone;
  children: ReactNode;
  className?: string;
}) {
  const colors = dotBadgeTones[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
        colors.bg,
        colors.text,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", colors.dot)} aria-hidden="true" />
      {children}
    </span>
  );
}
