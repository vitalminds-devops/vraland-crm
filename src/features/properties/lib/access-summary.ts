/** How much of a property a grant gives, in words: "1st Floor and 3 units". */
export function describeTargets(
  counts: { floorCount: number; unitCount: number },
  floors: { label: string }[] | undefined,
  parkingCount = 0,
): string {
  const parts = [
    describeFloors(counts.floorCount, floors),
    counts.unitCount ? `${counts.unitCount} ${counts.unitCount === 1 ? "unit" : "units"}` : "",
    parkingCount ? `${parkingCount} parking` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" and ") : "nothing";
}

function describeFloors(count: number, floors: { label: string }[] | undefined): string {
  if (!count) return "";
  if (floors && floors.length === count) {
    const labels = floors.map((floor) => floor.label);
    if (labels.length > 3) return `${labels.slice(0, 3).join(", ")} and ${labels.length - 3} more`;
    if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
    return labels.join(", ");
  }
  return `${count} ${count === 1 ? "floor" : "floors"}`;
}

/** One person's access on the people list: "Whole property", or what they see less what's held back. */
export function grantSummary(entry: {
  isWholeProperty: boolean;
  floorCount: number;
  unitCount: number;
  parkingCount: number;
  heldBackCount: number;
}): string {
  if (entry.isWholeProperty) return "Whole property";
  const given = describeTargets(entry, undefined, entry.parkingCount);
  return entry.heldBackCount ? `${given}, ${entry.heldBackCount} held back` : given;
}

/** "AS" from Ana Santos: the two letters on the avatar. */
export function initials(person: { firstName: string; lastName: string }): string {
  return `${person.firstName.charAt(0)}${person.lastName.charAt(0)}`.toUpperCase();
}
