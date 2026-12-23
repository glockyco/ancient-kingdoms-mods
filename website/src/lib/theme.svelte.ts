type Theme = "light" | "dark";
// Keep existing preferences and the first-paint script in app.html compatible.
const key = "mode-watcher-mode";
export const mode = $state<{ current: Theme }>({ current: "dark" });
let preference: Theme | null = null;
function apply() {
  const theme =
    preference ??
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  mode.current = theme;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;
}
export function setMode(theme: Theme) {
  preference = theme;
  apply();
  try {
    localStorage.setItem(key, theme);
  } catch {
    /* Keep the in-memory preference. */
  }
}
export function toggleMode() {
  setMode(mode.current === "dark" ? "light" : "dark");
}
export function watchTheme() {
  function read(value: string | null) {
    preference = value === "dark" || value === "light" ? value : null;
    apply();
  }
  try {
    read(localStorage.getItem(key));
  } catch {
    read(null);
  }
  function sync(event: StorageEvent) {
    if (event.key === key || event.key === null) read(event.newValue);
  }
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", apply);
  window.addEventListener("storage", sync);
  return () => {
    scheme.removeEventListener("change", apply);
    window.removeEventListener("storage", sync);
  };
}
