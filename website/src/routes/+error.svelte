<script lang="ts">
  import { page } from "$app/state";
  import { missingEntity } from "#lib/entities/missing.ts";
  import { openSearchWithQuery } from "#lib/search/palette-state.svelte.ts";
  import { GITHUB_URL } from "#lib/constants/links.ts";

  const missing = $derived(page.status === 404);
  const server = $derived(page.status >= 500);
  const heading = $derived(
    missing
      ? "Page not found"
      : server
        ? "The server couldn’t load this page"
        : "This page couldn’t be opened",
  );
  const context = $derived(missing ? missingEntity(page.url.pathname) : null);
  const destinations = [
    ["/", "Home"],
    ["/items", "Items"],
    ["/monsters", "Monsters"],
    ["/zones", "Zones"],
    ["/map", "Map"],
  ];
</script>

<svelte:head>
  <title>{page.status} · {heading} - Ancient Kingdoms</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<section
  class="container mx-auto max-w-3xl space-y-5 px-5 py-12 md:py-20"
  aria-labelledby="recovery-title"
>
  <header class="space-y-2">
    <p class="text-sm font-semibold text-muted-foreground">
      Error {page.status}
    </p>
    <h1 id="recovery-title" class="text-3xl font-bold">{heading}</h1>
    {#if missing}
      <p>This link may be out of date or the address may be misspelled.</p>
    {:else if server}
      <p>
        Please try again in a few minutes. You can still try one of the links
        below.
      </p>
    {:else}
      <p>Check the address or choose a destination below.</p>
    {/if}
  </header>
  <div class="flex flex-wrap items-center gap-4">
    {#if context}<a
        class="reference-link inline-flex min-h-11 items-center"
        href={context.category.href}
      >
        Browse {context.category.label}
      </a>{/if}
    <button
      type="button"
      class="js-only min-h-11 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      onclick={() => openSearchWithQuery(context?.suggestion ?? "")}
    >
      Search the Compendium
    </button>
  </div>
  <nav aria-label="Recovery links" class="flex flex-wrap gap-x-6 border-y py-2">
    {#each destinations as [href, label] (href)}
      <a {href} class="reference-link inline-flex min-h-11 items-center">
        {label}
      </a>
    {/each}
  </nav>
  {#if missing}
    <a
      class="reference-link inline-flex min-h-11 items-center"
      href={GITHUB_URL + "/issues/new"}
      referrerpolicy="no-referrer"
    >
      Report a broken link
    </a>
  {/if}
</section>
