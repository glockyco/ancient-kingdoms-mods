<script lang="ts">
  import "../app.css";
  import JsonLd from "#lib/components/JsonLd.svelte";
  import {
    buildOrganization,
    buildPerson,
    buildWebSite,
  } from "#lib/seo/jsonld.ts";
  import { watchTheme, setMode } from "#lib/theme.svelte.ts";
  import { afterNavigate, beforeNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import SearchPalette from "#lib/components/search/SearchPalette.svelte";
  import {
    openSearchPalette,
    searchPalette,
  } from "#lib/search/palette-state.svelte.ts";
  import LoadingOverlay from "#lib/components/LoadingOverlay.svelte";
  import { onMount } from "svelte";
  import { getNormalizedUrlSearch } from "#lib/utils/url.ts";
  import SiteHeader from "#lib/components/site-header/SiteHeader.svelte";
  import SiteFooter from "#lib/components/site-footer/SiteFooter.svelte";
  import RoundingScope from "#lib/components/RoundingScope.svelte";

  let { children } = $props();

  function revealSection() {
    // On a direct visit the router can finish before the browser sets :target.
    const fragment = window.location.hash.slice(1);
    if (!fragment) return;
    const target =
      document.getElementById(fragment) ?? document.querySelector(":target");
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  afterNavigate(revealSection);

  const websiteNode = buildWebSite();
  const organizationNode = buildOrganization();
  const personNode = buildPerson();

  // The map fills the viewport with its own sidebar, search, and controls,
  // all placed against the screen edges, so it keeps the whole screen.
  const isMap = $derived(
    page.url.pathname === "/map" || page.url.pathname.startsWith("/map/"),
  );
  // The home page shows its own large search field.
  const isHome = $derived(page.url.pathname === "/");

  onMount(watchTheme);
  onMount(() => {
    // Read by the recovery script in app.html.
    (window as { __sitebooted?: boolean }).__sitebooted = true;
    // Allow forcing theme via URL parameter (e.g. ?theme=dark for embeds)
    const themeParam = new URLSearchParams(getNormalizedUrlSearch()).get(
      "theme",
    );
    if (themeParam === "dark" || themeParam === "light") {
      setMode(themeParam);
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/service-worker.js", {
        type: "module",
      });
    }
  });

  // The map binds the same shortcut to its own search, which keeps map
  // placements and moves the map to the selected result.
  function handleKeydown(event: KeyboardEvent) {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") {
      return;
    }
    if (page.url.pathname === "/map" || page.url.pathname.startsWith("/map/")) {
      return;
    }
    event.preventDefault();
    if (searchPalette.open) searchPalette.open = false;
    else openSearchPalette();
  }

  // Auto-update service worker on navigation
  beforeNavigate(async ({ shallow, type }) => {
    if (shallow && type === "goto") return;
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.ready;
    if (registration.waiting) {
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    }
  });
</script>

<svelte:head>
  <noscript>
    <style>
      .loading-overlay,
      .js-only {
        display: none !important;
      }
    </style>
  </noscript>
</svelte:head>

<JsonLd node={websiteNode} />
<JsonLd node={organizationNode} />
<JsonLd node={personNode} />

<svelte:window onhashchange={revealSection} onkeydown={handleKeydown} />

<LoadingOverlay />
<SearchPalette />
<a href="#main-content" class="skip-link">Skip to content</a>
{#if !isMap}
  <SiteHeader search={!isHome} homeLayout={isHome} />
{/if}
<main id="main-content" tabindex="-1">
  {#key page.url.pathname}
    <RoundingScope>
      {@render children()}
    </RoundingScope>
  {/key}
</main>
{#if !isMap}
  <SiteFooter />
{/if}

<style>
  .skip-link {
    position: fixed;
    top: 1rem;
    left: 1rem;
    z-index: 100;
    transform: translateY(calc(-100% - 1rem));
    border-radius: var(--radius);
    background: var(--background);
    padding: 0.75rem 1rem;
    color: var(--foreground);
  }

  .skip-link:focus {
    transform: none;
    outline: 2px solid var(--ring);
  }
</style>
