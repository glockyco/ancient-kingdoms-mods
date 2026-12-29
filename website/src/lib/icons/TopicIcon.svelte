<!-- @component
  The symbol of a topic in its color. `plain` leaves the color out, so the symbol takes the
  color of the text around it or one from `class`, for example inside a button.
-->
<script lang="ts">
  import EntityGlyph from "#lib/components/EntityGlyph.svelte";
  import { cn } from "#lib/utils.js";
  import { TOPICS, type Topic } from "./topics.ts";

  let {
    topic,
    size,
    plain = false,
    class: className,
  }: {
    topic: Topic;
    size?: number;
    plain?: boolean;
    class?: string;
  } = $props();
</script>

<EntityGlyph
  icon={TOPICS[topic].icon}
  {size}
  class={cn("shrink-0", !plain && TOPICS[topic].tone, className)}
/>
