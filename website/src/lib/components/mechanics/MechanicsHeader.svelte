<!-- @component
  The search text, breadcrumb and title of a mechanics page, from its entry in the registry.
  A page with a layout of its own uses this instead of MechanicsPage.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import { mechanicsPage, type MechanicsRoute } from "#lib/data/mechanics.ts";

  interface Props {
    href: MechanicsRoute;
    /** What search engines show under the title. */
    description: string;
    /** The title in search engines and the browser tab, when it differs from the heading. */
    searchTitle?: string;
    /** An introduction that belongs to the title. */
    children?: Snippet;
  }

  let { href, description, searchTitle, children }: Props = $props();

  const page = $derived(mechanicsPage(href));
  const heading = $derived(page.heading ?? page.title);
</script>

{#snippet title()}
  <h1 class="text-3xl font-bold">{heading}</h1>
{/snippet}

<Seo
  title="{searchTitle ?? heading} - Ancient Kingdoms"
  {description}
  path={href}
/>
<Breadcrumb
  items={[
    { label: "Home", href: "/" },
    { label: "Mechanics", href: "/mechanics" },
    { label: page.title },
  ]}
/>
{#if children}
  <header class="space-y-3">
    {@render title()}
    {@render children()}
  </header>
{:else}
  {@render title()}
{/if}
