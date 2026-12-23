<script lang="ts">
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Seo
  title="Item Source Coverage - Ancient Kingdoms"
  description="Items with unresolved sources in Ancient Kingdoms, including possible chest rewards. Follow each item for the evidence."
  path="/source-coverage"
/>
<div class="container mx-auto max-w-5xl px-4 py-8 sm:px-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Items", href: "/items" },
      { label: "Item Source Coverage" },
    ]}
  />
  <header class="page-heading">
    <h1 class="text-3xl font-bold">Item Source Coverage</h1>
    <p class="lead">
      {data.gaps.length}
      {data.gaps.length === 1 ? "item has" : "items have"} no confirmed source. These
      items may still be obtainable.
    </p>
  </header>
  {#each ["unknown", "contents"] as kind (kind)}
    {@const group = data.gaps.filter((gap) => gap.note.kind === kind)}
    {#if group.length}
      <section class="mt-8 space-y-3">
        <h2 class="text-xl font-semibold">
          {kind === "unknown" ? "Source unknown" : "Possible chest rewards"} ({group.length})
        </h2>
        {#if kind === "contents"}
          <p class="text-sm text-muted-foreground">
            The chests that can contain these items also have no confirmed
            source.
          </p>
        {/if}
        <ul class="grid gap-x-4 sm:grid-cols-2">
          {#each group as gap (gap.id)}
            <li>
              <a
                class="reference-link inline-flex min-h-11 items-center"
                href={`/items/${gap.id}`}
              >
                {gap.name}
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  {/each}
</div>
