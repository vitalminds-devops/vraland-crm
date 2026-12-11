/**
 * Which bill lines go on one computation sheet. Any of them can be merged (`?line=a&line=b`).
 * With none picked, the first unit that has a House improvement opens merged with it, as the
 * sales team hands it out; otherwise the first line. Old `merge:<unit line>` links still work.
 */
export function sheetSelection(
  sections: readonly { id: string }[],
  lines: readonly {
    id?: string | null;
    unitId?: string | null;
    houseImprovement?: boolean;
    parking?: boolean;
  }[],
  requested: string | readonly string[] | undefined,
): string[] {
  const withImprovements = (unitLineId: string) => {
    const unit = lines.find((line) => line.id === unitLineId);
    if (!unit?.unitId || unit.houseImprovement || unit.parking) return [unitLineId];
    return [
      unitLineId,
      ...lines.flatMap((line) =>
        line.houseImprovement && line.unitId === unit.unitId && line.id ? [line.id] : [],
      ),
    ];
  };
  const asked = (typeof requested === "string" ? [requested] : (requested ?? [])).flatMap((id) =>
    id.startsWith("merge:") ? withImprovements(id.slice(6)) : [id],
  );
  const picked = sections.filter((section) => asked.includes(section.id)).map(({ id }) => id);
  if (picked.length) return picked;
  for (const section of sections) {
    const merged = withImprovements(section.id);
    if (merged.length > 1)
      return sections.filter((each) => merged.includes(each.id)).map(({ id }) => id);
  }
  return sections.slice(0, 1).map(({ id }) => id);
}
