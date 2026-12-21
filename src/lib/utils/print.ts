/** Opens the browser's print window in the light theme (paper is white), then restores the reader's. */
export function printInLightTheme() {
  const root = document.documentElement;
  const dark = root.classList.contains("dark");
  root.classList.remove("dark");
  window.print();
  if (dark) root.classList.add("dark");
}
