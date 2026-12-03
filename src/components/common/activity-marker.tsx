import {
  Archive,
  ArrowRightLeft,
  Building2,
  CalendarCheck,
  CalendarDays,
  FileCheck2,
  FileUp,
  KeyRound,
  ListChecks,
  Pencil,
  Percent,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
  Undo2,
  UserRoundCog,
} from "lucide-react";
import type { ReactNode } from "react";
import type { TimelineTone } from "./timeline";

/** The most specific match wins, so these are checked before the generic verbs below. */
const specific: [match: string, icon: ReactNode, tone: TimelineTone][] = [
  ["units_released", <Undo2 key="i" />, "amber"],
  ["units_changed", <Building2 key="i" />, "blue"],
  ["inventory_changed", <Building2 key="i" />, "blue"],
  ["stage_change", <ArrowRightLeft key="i" />, "blue"],
  ["commission", <Percent key="i" />, "purple"],
  ["agent_reassigned", <UserRoundCog key="i" />, "purple"],
  ["note_added", <StickyNote key="i" />, "gray"],
  ["requirement", <FileCheck2 key="i" />, "gray"],
  ["document.uploaded", <FileUp key="i" />, "gray"],
  ["access", <KeyRound key="i" />, "purple"],
  ["viewing.", <CalendarCheck key="i" />, "blue"],
  ["calendar.", <CalendarDays key="i" />, "blue"],
  ["task.", <ListChecks key="i" />, "gray"],
];

const generic: [match: string, icon: ReactNode, tone: TimelineTone][] = [
  ["created", <Plus key="i" />, "green"],
  ["deleted", <Trash2 key="i" />, "red"],
  ["archived", <Archive key="i" />, "red"],
  ["restored", <RotateCcw key="i" />, "green"],
];

/** A timeline marker for an activity, from its type ("deal.units_released"): what happened, at a glance. */
export function activityMarker(type: string): { icon: ReactNode; tone: TimelineTone } {
  const [, icon, tone] = specific.find(([match]) => type.includes(match)) ??
    generic.find(([match]) => type.endsWith(match)) ?? [type, <Pencil key="i" />, "gray"];
  return { icon, tone };
}
