/*
 * Site storage that a browser may block. Reading `localStorage` itself throws
 * then, so every access goes through these guards and a choice lasts only
 * until the page closes.
 */

/** The stored value, or null when there is none or storage is blocked. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Store a value where the browser allows it. */
export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Blocked or full storage only loses the saved choice.
  }
}
