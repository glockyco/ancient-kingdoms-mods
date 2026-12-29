<!-- @component
  One section of a mechanics page, in its own card. Its heading and symbol come from the
  page's contents, so the contents, site search and the page name it alike.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import { getMechanicsSection } from "./context";

  interface Props {
    id: string;
    /** Words of the heading that open a page. */
    link?: { text: string; href: string };
    /** One or two sentences under the heading. */
    description?: Snippet;
    /** Replaces the spacing, size and color of the text. */
    class?: string;
    children: Snippet;
  }

  let {
    id,
    link,
    description,
    class: className = "space-y-4 text-sm text-muted-foreground",
    children,
  }: Props = $props();

  const find = getMechanicsSection();
  const section = $derived(find(id));
  const words = $derived.by(() => {
    if (!link) return null;
    const parts = section.label.split(link.text);
    if (parts.length !== 2)
      throw new Error(`"${section.label}" does not name "${link.text}" once`);
    return { before: parts[0], after: parts[1] };
  });
</script>

{#snippet heading()}
  {#if link && words}
    {words.before}<a href={link.href} class="reference-link">
      {link.text}
    </a>{words.after}
  {:else}
    {section.label}
  {/if}
{/snippet}

<Card.Root {id} class="bg-muted/30">
  <Card.Header>
    <!-- A section without a symbol is a part of the section around it. -->
    <Card.Title level={section.topic ? 2 : 3} topic={section.topic}>
      {@render heading()}
    </Card.Title>
    {#if description}
      <Card.Description>{@render description()}</Card.Description>
    {/if}
  </Card.Header>
  <Card.Content class={className}>{@render children()}</Card.Content>
</Card.Root>
