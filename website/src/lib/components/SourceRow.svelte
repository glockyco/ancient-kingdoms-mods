<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import EntityIcon from "./EntityIcon.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";
  import MapLink from "./MapLink.svelte";

  let {
    label,
    name,
    href,
    imagePath,
    fallback,
    target,
    source,
    children,
  }: {
    label: string;
    name: string;
    href: string;
    imagePath?: string | null;
    fallback: ComponentProps<typeof EntityIcon>["fallback"];
    target: Pick<
      ComponentProps<typeof MapLink>,
      "entityId" | "entityType" | "name"
    > | null;
    source: Snippet;
    children: Snippet;
  } = $props();
</script>

<div
  class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0 @xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]"
>
  <div class="min-w-0">
    <h3>
      <a
        {href}
        class="group inline-flex max-w-full items-center gap-3 rounded-sm align-middle focus-visible:outline-2 focus-visible:outline-ring"
      >
        <EntityIcon
          src={imagePath ? generatedImageAsset(imagePath) : null}
          {fallback}
          size={40}
          alt=""
          class={imagePath ? "" : "text-currency [&>svg]:size-6"}
        />
        <span class="min-w-0">
          <span class="block text-sm font-medium text-muted-foreground">
            {label}
          </span>
          <span
            class="block font-semibold text-reference-link underline-offset-4 group-hover:underline"
          >
            {name}
          </span>
        </span>
      </a>
    </h3>
    <div
      class="mt-1 pl-13 text-muted-foreground [&_a]:text-muted-foreground [&_a]:decoration-muted-foreground/50 [&_a:hover]:text-reference-link"
    >
      {@render source()}
    </div>
  </div>
  <div
    class="col-span-full row-start-2 space-y-1 pl-13 tabular-nums @xl:pl-0 @xl:col-span-1 @xl:col-start-2 @xl:row-start-1"
  >
    {@render children()}
  </div>
  {#if target}
    <div class="col-start-2 row-start-1 @xl:col-start-3 [&>a]:min-h-10">
      <MapLink {...target} compact />
    </div>
  {/if}
</div>
