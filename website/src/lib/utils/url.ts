import { goto } from "$app/navigation";
import { page } from "$app/state";
import { untrack } from "svelte";

// A table and its stat panel may both restore preferences in one render.
// Build on the pending URL until the router has applied the replacement.
let pending: { from: string; url: URL } | undefined;

export function replacePageUrl(update: (url: URL) => void): void {
  const from = window.location.href;
  const previous = pending?.from === from ? pending.url.href : from;
  const url = new URL(previous);
  update(url);
  if (url.href === previous) return;
  const request = { from, url };
  pending = request;
  queueMicrotask(async () => {
    if (pending !== request) return;
    try {
      if (window.location.href !== from || url.href === from) return;
      // eslint-disable-next-line svelte/no-navigation-without-resolve -- derived from the current browser URL
      await goto(url, {
        shallow: true,
        replace: true,
        state: untrack(() => page.state),
      });
    } finally {
      if (pending === request) pending = undefined;
    }
  });
}

/** Steam links can contain literal HTML-escaped separators. Normalize before
 * parsing, and keep the router's history entry intact when sharing again. */
export function getNormalizedUrlSearch(): string {
  const search = window.location.search;
  if (!search.includes("&amp;")) return search;
  replacePageUrl((url) => {
    url.search = url.search.replaceAll("&amp;", "&");
  });
  return search.replaceAll("&amp;", "&");
}
