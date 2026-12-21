import manifest from "./entity-manifest.json";

// Read one slug only. Never pass a request URL, query string or decoded
// path separators to the palette or to an external reporting service.
export function missingEntity(pathname: string) {
  const match = /^(\/[^/]+)\/([^/]+)\/?$/.exec(pathname);
  if (!match || match[1] === "/map") return null;
  const entity = manifest.find((entry) => entry.detailPrefix === match[1]);
  if (!entity) return null;
  const category = { href: entity.overviewHref, label: entity.pluralLabel };
  let suggestion = "";
  if (match[2].length <= 240) {
    try {
      const slug = decodeURIComponent(match[2]);
      if (/^[\p{L}\p{N} _-]{2,80}$/u.test(slug) && /\p{L}/u.test(slug)) {
        suggestion = slug.replace(/[ _-]+/g, " ").trim();
      }
    } catch {
      // An incomplete escape still has a useful category link.
    }
  }
  return { category, suggestion };
}
