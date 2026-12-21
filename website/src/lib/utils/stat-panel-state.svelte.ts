/* eslint-disable svelte/prefer-svelte-reactivity */
import { afterNavigate } from "$app/navigation";
import { getNormalizedUrlSearch, replacePageUrl } from "#lib/utils/url.ts";

const URL_KEY = "statsPanel";

/**
 * Persisted stat panel open/close state (URL param + localStorage).
 * Must be called during component initialization (top-level <script>).
 */
export function createStatPanelState(storageKey: string): { open: boolean } {
  let open = $state(false);
  let routerReady = $state(false);

  afterNavigate(({ shallow, type }) => {
    if (shallow && type === "goto") return;

    if (!routerReady) {
      const urlValue = new URLSearchParams(getNormalizedUrlSearch()).get(
        URL_KEY,
      );
      if (urlValue !== null) {
        open = urlValue === "1";
      } else {
        try {
          open = localStorage.getItem(storageKey) === "1";
        } catch {
          // localStorage unavailable
        }
      }
      routerReady = true;
    }
  });

  $effect(() => {
    if (!routerReady) return;

    try {
      if (open) {
        localStorage.setItem(storageKey, "1");
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // localStorage unavailable
    }

    replacePageUrl((url) => {
      if (open) url.searchParams.set(URL_KEY, "1");
      else url.searchParams.delete(URL_KEY);
    });
  });

  return {
    get open() {
      return open;
    },
    set open(v: boolean) {
      open = v;
    },
  };
}
