/**
 * A contact's spouse fields as saved: only a married contact keeps a spouse. `spouseName` is the
 * full name in order (first, middle, last), as the CTS and the contact page show it.
 */
export function spouseFields(value: {
  civilStatus?: string | null;
  spouseFirstName?: string | null;
  spouseMiddleName?: string | null;
  spouseLastName?: string | null;
}) {
  const married = value.civilStatus === "Married";
  const part = (name?: string | null) => (married && name ? name : null);
  const spouseFirstName = part(value.spouseFirstName);
  const spouseMiddleName = part(value.spouseMiddleName);
  const spouseLastName = part(value.spouseLastName);
  const spouseName =
    [spouseFirstName, spouseMiddleName, spouseLastName].filter(Boolean).join(" ") || null;
  return { spouseFirstName, spouseMiddleName, spouseLastName, spouseName };
}
