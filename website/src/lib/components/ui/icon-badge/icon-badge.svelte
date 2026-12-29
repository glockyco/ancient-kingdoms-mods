<script lang="ts">
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import type { Snippet } from "svelte";
  import type { HTMLAnchorAttributes } from "svelte/elements";
  import { ICON_BADGE } from "#lib/styles/badge.ts";

  interface Props extends Omit<HTMLAnchorAttributes, "children"> {
    /** Link destination - if provided, renders as <a>, otherwise <span> */
    href?: string;
    /** What the badge names, which gives it its symbol */
    topic: Topic;
    /** Additional classes for the badge container */
    class?: string;
    /** Badge label content */
    children: Snippet;
  }

  let {
    href,
    topic,
    class: className = "",
    children,
    ...rest
  }: Props = $props();

  const isLink = $derived(!!href);
  const badgeClass = $derived(
    `${ICON_BADGE.base} ${isLink ? ICON_BADGE.link : ICON_BADGE.static} ${className}`.trim(),
  );
</script>

<svelte:element
  this={isLink ? "a" : "span"}
  {href}
  class={badgeClass}
  {...rest}
>
  <TopicIcon {topic} class={ICON_BADGE.iconSize} />
  {@render children()}
</svelte:element>
