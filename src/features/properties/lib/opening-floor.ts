/** The floor a unit picker opens on: a lone floor, else the picked units' floor when listed. */
export function openingFloor(
  floors: readonly { id: string }[],
  initialFloorId: string | null | undefined,
): string | null {
  if (floors.length === 1) return floors[0].id;
  return floors.some((floor) => floor.id === initialFloorId) ? initialFloorId! : null;
}
