<!-- @component
  A quiet link to an entry's place on the map, beside or on top of the entry.
-->
<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import { buildEntityUrl, type MapLinkType } from "#lib/map/entity-link.ts";

  interface Props {
    type: MapLinkType;
    id: string;
    /** What the map shows, for screen readers. */
    name: string;
  }

  let { type, id, name }: Props = $props();
</script>

<a
  href={buildEntityUrl(id, type)}
  class="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
  aria-label="Show {name} on the map"
  title="Show on the map"
>
  <TopicIcon topic="place" class="size-4" />
</a>
