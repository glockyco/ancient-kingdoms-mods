<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Topic } from "#lib/icons/topics.ts";
  import type { HTMLAnchorAttributes } from "svelte/elements";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import {
    entityImageUrl,
    type EntityImageDomain,
  } from "#lib/utils/entityImage.ts";
  import { cn } from "#lib/utils.js";
  import { getQualityBorderClass } from "#lib/utils/format.ts";

  /**
   * A link to an entity with an explicit presentation contract.
   *
   * The default `text` variant participates in the surrounding text baseline.
   * The `reference` variant is an atomic icon-and-label unit for structured
   * flex, grid, and table layouts. A parent containing a reference alongside
   * other content remains responsible for aligning that complete composition.
   * Use `reference` when the entity is the subject of a row, list entry or fact.
   * Keep `text` in sentences, prices, "+N more" links, lines that name several
   * monsters and map popups.
   *
   * `imageAvailable` is deliberately nullable: callers can pass the raw
   * `visual_public_path` LEFT JOIN sentinel and the component will not build an
   * image URL until that sentinel is non-null. An explicit `imageSrc` always
   * wins, which also makes this useful for assets outside the standard layout.
   */
  interface Props extends Omit<HTMLAnchorAttributes, "children" | "href"> {
    href: string;
    name: string;
    domain?: EntityImageDomain;
    entityId?: string;
    imageKind?: string;
    imageSrc?: string | null;
    imageAvailable?: string | boolean | null;
    imageWidth?: number | null;
    imageHeight?: number | null;
    fallback?: Topic;
    size?: number;
    variant?: "text" | "reference";
    colorClass?: string;
    qualityClass?: string;
    /** Item quality; frames the icon in that quality's color. */
    quality?: number | null;
    nameClass?: string;
    maxWidth?: string;
    trailing?: Snippet;
    children?: Snippet;
  }

  let {
    href,
    name,
    domain,
    entityId,
    imageKind,
    imageSrc = null,
    imageAvailable,
    imageWidth,
    imageHeight,
    fallback,
    size = 28,
    variant = "text",
    colorClass = "text-reference-link",
    qualityClass,
    quality = null,
    class: className,
    nameClass,
    maxWidth,
    trailing,
    children,
    ...rest
  }: Props = $props();

  const isReference = $derived(variant === "reference");

  const resolvedImageSrc = $derived.by(() => {
    if (!isReference) return null;
    if (imageSrc) return imageSrc;
    if (imageAvailable == null || imageAvailable === false) return null;
    if (!domain) return null;
    const hrefPath = href.split(/[?#]/, 1)[0];
    const resolvedEntityId =
      entityId ?? hrefPath.split("/").filter(Boolean).pop();
    if (!resolvedEntityId) return null;

    const kind =
      imageKind ??
      (domain === "item" || domain === "skill" ? "icon" : "primary");

    return generatedImageAsset(
      entityImageUrl(domain, resolvedEntityId, kind).slice(1),
    );
  });

  const renderedTrailing = $derived(trailing ?? children);
</script>

<a
  {href}
  class={cn(
    "min-w-0 max-w-full hover:underline",
    isReference
      ? "inline-flex items-center gap-2 align-middle"
      : "align-baseline",
    colorClass,
    maxWidth && "overflow-hidden whitespace-nowrap",
    className,
  )}
  style:max-width={maxWidth}
  {...rest}
>
  {#if isReference}
    <EntityIcon
      src={resolvedImageSrc}
      alt=""
      {fallback}
      {size}
      width={imageWidth ?? size}
      height={imageHeight ?? size}
      class="shrink-0"
      borderClass={quality == null ? undefined : getQualityBorderClass(quality)}
    />
  {/if}
  <span class={cn("min-w-0", maxWidth && "truncate", qualityClass, nameClass)}>
    {name}
  </span>{#if renderedTrailing}
    {@render renderedTrailing()}
  {/if}
</a>
