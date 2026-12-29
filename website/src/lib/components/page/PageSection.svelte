<!-- @component
  A section of a page, or with level 3 a part of one. Its heading stands above its content,
  and `boxed` puts text and facts into the box that tables bring themselves. A section names
  its topic, which gives it the same icon on every page. `grouped` indents its parts, so that
  a reader sees where the section ends.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import SectionHeading from "./SectionHeading.svelte";
  import type { Topic } from "#lib/icons/topics.ts";

  type Props = {
    title: string;
    /** Set when a link or a table's label points to the heading. */
    id?: string;
    boxed?: boolean;
    /** Text that explains the content, between the heading and the content. */
    description?: Snippet;
    /** A link that explains the section, at the end of the heading's line. */
    aside?: Snippet;
    children: Snippet;
  } & (
    | { level?: 2; topic: Topic; grouped?: boolean }
    | { level: 3; topic?: never; grouped?: never }
  );

  let {
    title,
    level = 2,
    topic,
    grouped = false,
    id,
    boxed = false,
    description,
    aside,
    children,
  }: Props = $props();
</script>

<section class={level === 2 ? "space-y-4" : "space-y-2"}>
  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    {#if topic}
      <SectionHeading {topic} {id}>{title}</SectionHeading>
    {:else}
      <h3 {id} class="scroll-mt-4 text-lg font-semibold">{title}</h3>
    {/if}
    {@render aside?.()}
  </div>
  {#if description}
    <div class="text-sm text-muted-foreground">{@render description()}</div>
  {/if}
  {#if boxed}
    <div class="@container rounded-lg border bg-muted/30 p-4">
      {@render children()}
    </div>
  {:else}
    <div
      class={[
        "space-y-6",
        grouped && "border-l-2 border-muted-foreground/40 pl-3 sm:pl-5",
      ]}
    >
      {@render children()}
    </div>
  {/if}
</section>
