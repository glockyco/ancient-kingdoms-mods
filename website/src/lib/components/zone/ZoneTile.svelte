<!-- @component
  One entry of a zone page: a picture, a name and a short note, with a link to the map.
-->
<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import ItemHover from "#lib/components/ItemHover.svelte";
  import { getQualityBorderClass } from "#lib/utils/format.ts";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import type { MapLinkType } from "#lib/map/entity-link.ts";
  import MapPin from "./MapPin.svelte";

  interface Props {
    name: string;
    note?: string | null;
    href?: string | null;
    /** The item the entry is about. It sets the link, the tooltip and the frame of the picture. */
    item?: { id: string; quality: number } | null;
    /** Path of the picture below the site root. */
    image?: string | null;
    /** Shown in place of a picture. */
    topic?: Topic;
    map?: { type: MapLinkType; id: string; name?: string } | null;
  }

  let { name, note, href, item, image, topic, map }: Props = $props();

  const target = $derived(item ? `/items/${item.id}` : href);
</script>

{#snippet body()}
  {#if topic && !image}
    <span
      class="flex size-10 shrink-0 items-center justify-center rounded-md border text-muted-foreground"
      aria-hidden="true"
    >
      <TopicIcon {topic} class="size-5" />
    </span>
  {:else}
    <EntityIcon
      src={image ? generatedImageAsset(image) : null}
      alt=""
      size={40}
      borderClass={item ? getQualityBorderClass(item.quality) : undefined}
    />
  {/if}
  <span class="min-w-0">
    <span class={["block font-medium", target && "reference-link"]}>
      {name}
    </span>
    {#if note}
      <span class="block text-sm text-muted-foreground">{note}</span>
    {/if}
  </span>
{/snippet}

<li class="flex min-w-0 items-center gap-1">
  {#if item}
    <ItemHover itemId={item.id} lazyTooltip imageAvailable={image ?? null}>
      {#snippet children(props)}
        <a
          {...props}
          href={target}
          class="flex min-h-12 min-w-0 items-center gap-3 py-1"
        >
          {@render body()}
        </a>
      {/snippet}
    </ItemHover>
  {:else if href}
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
