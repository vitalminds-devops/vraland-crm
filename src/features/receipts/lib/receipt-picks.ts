/**
 * What a lead holds after another AR: its earlier units and parking plus the new AR's, so an
 * earlier AR's units stay reserved while its money is held. A deal holds units in one tower, so an
 * AR for another tower than the units already held is refused (the reason is returned).
 */
export function mergeReceiptPicks(
  held: {
    propertyId: string | null;
    unitIds: readonly string[];
    parkingSlotIds: readonly string[];
  },
  next: {
    propertyId: string | null;
    unitIds: readonly string[];
    parkingSlotIds: readonly string[];
  },
):
  { propertyId: string | null; unitIds: string[]; parkingSlotIds: string[] } | { refused: string } {
  const holds = held.unitIds.length > 0 || held.parkingSlotIds.length > 0;
  if (holds && held.propertyId && next.propertyId && held.propertyId !== next.propertyId)
    return {
      refused:
        "This lead already holds units in another tower from an earlier AR. Pick units in that tower.",
    };
  return {
    propertyId: next.propertyId ?? held.propertyId,
    unitIds: [...new Set([...held.unitIds, ...next.unitIds])],
    parkingSlotIds: [...new Set([...held.parkingSlotIds, ...next.parkingSlotIds])],
  };
}
