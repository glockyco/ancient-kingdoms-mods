<!-- @component
  One entry of a zone page: a picture, a name and a short note, with a link to the map.
-->
<script lang="ts">
  import type { Component } from "svelte";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import type { MapLinkType } from "#lib/map/entity-link.ts";
  import MapPin from "./MapPin.svelte";

  interface Props {
    name: string;
    note?: string | null;
    href?: string | null;
    /** Path of the picture below the site root. */
    image?: string | null;
    /** Shown in place of a picture. */
    icon?: Component<{ class?: string }>;
    map?: { type: MapLinkType; id: string; name?: string } | null;
  }

  let { name, note, href, image, icon: Icon, map }: Props = $props();
</script>

{#snippet body()}
  {#if Icon && !image}
    <span
      class="flex size-10 shrink-0 items-center justify-center rounded-md border text-muted-foreground"
      aria-hidden="true"
    >
      <Icon class="size-5" />
    </span>
  {:else}
    <EntityIcon src={image ? `/${image}` : null} alt="" size={40} />
  {/if}
  <span class="min-w-0">
    <span class={["block font-medium", href && "reference-link"]}>{name}</span>
    {#if note}
      <span class="block text-sm text-muted-foreground">{note}</span>
    {/if}
  </span>
{/snippet}

<li class="flex min-w-0 items-center gap-1">
  {#if href}
    <a {href} class="flex min-h-12 min-w-0 items-center gap-3 py-1">
      {@render body()}
    </a>
  {:else}
    <div class="flex min-h-12 min-w-0 items-center gap-3 py-1">
      {@render body()}
    </div>
  {/if}
  {#if map}<MapPin type={map.type} id={map.id} name={map.name ?? name} />{/if}
</li>
