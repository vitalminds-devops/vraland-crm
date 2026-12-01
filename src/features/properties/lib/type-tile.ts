import {
  BriefcaseBusiness,
  Building,
  Hotel,
  House,
  LandPlot,
  Shapes,
  Store,
  Tractor,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { ListCardTone } from "@/components/common/list-card";

/** Each property type's tile: its own icon, coloured by group (homes, land, business). */
const typeTiles: Record<string, { icon: LucideIcon; tone: ListCardTone }> = {
  condominium: { icon: Hotel, tone: "purple" },
  house_and_lot: { icon: House, tone: "purple" },
  townhouse: { icon: Building, tone: "purple" },
  lot: { icon: LandPlot, tone: "blue" },
  farm: { icon: Tractor, tone: "blue" },
  commercial: { icon: Store, tone: "navy" },
  office: { icon: BriefcaseBusiness, tone: "navy" },
  warehouse: { icon: Warehouse, tone: "navy" },
};

export const propertyTypeTile = (type: string) =>
  typeTiles[type] ?? { icon: Shapes, tone: "gray" as const };
