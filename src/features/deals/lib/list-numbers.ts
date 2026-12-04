const counter = /counter\((docx-num-[\w-]+), ([\w-]+)\)/g;

/**
 * The preview library draws "3.03" (Word's "%1.%2" with a zero-padded item) as "03.03": every
 * part of a list number takes the item level's format. Word gives each part its own level's
 * format, so this rewrites the generated CSS that way. A level's own format is the last counter
 * in its own rule.
 */
export function ownLevelFormats(css: string): string {
  const own = new Map<string, string>();
  for (const content of css.match(/content:[^;]*;/g) ?? []) {
    const last = [...content.matchAll(counter)].at(-1);
    if (last) own.set(last[1], last[2]);
  }
  return css.replace(
    counter,
    (match, name: string, format: string) => `counter(${name}, ${own.get(name) ?? format})`,
  );
}
