<!-- @component
  A section of a page, or with level 3 a part of one. Its heading stands above its content,
  and `boxed` puts text and facts into the box that tables bring themselves.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    level?: 2 | 3;
    /** Set when a link or a table's label points to the heading. */
    id?: string;
    boxed?: boolean;
    /** Text that explains the content, between the heading and the content. */
    description?: Snippet;
    /** A link that explains the section, at the end of the heading's line. */
    aside?: Snippet;
    children: Snippet;
  }

  let {
    title,
    level = 2,
    id,
    boxed = false,
    description,
    aside,
    children,
  }: Props = $props();
</script>

<section class={level === 2 ? "space-y-3" : "space-y-2"}>
  <div class="flex flex-wrap items-baseline justify-between gap-x-4">
    <svelte:element
      this={`h${level}`}
      {id}
      class={["scroll-mt-4 font-semibold", level === 2 && "text-xl"]}
    >
      {title}
    </svelte:element>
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
    <div class="space-y-6">{@render children()}</div>
  {/if}
</section>
