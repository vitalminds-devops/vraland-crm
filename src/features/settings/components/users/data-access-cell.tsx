"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  dataScopePermissions,
  permissionMetadata,
  type DataScope,
} from "@/lib/permissions/catalog";

/** Short forms for the table column; the tooltip carries the full description. */
const shortLabels: Record<DataScope, string> = {
  own: "Own records",
  broker_team: "Own + agents'",
  organization: "All records",
};

export function DataAccessCell({ scope }: { scope: DataScope }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-default whitespace-nowrap text-muted-foreground">
          {shortLabels[scope]}
        </span>
      </TooltipTrigger>
      <TooltipContent>{permissionMetadata[dataScopePermissions[scope]].description}</TooltipContent>
    </Tooltip>
  );
}
