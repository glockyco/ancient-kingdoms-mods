<script lang="ts">
  import type { Component } from "svelte";
  import type { Profession } from "#lib/queries/professions.ts";
  import EntityIcon from "#lib/components/EntityIcon.svelte";
  import { generatedImageAsset } from "#lib/utils/generated-image-asset.ts";

  let {
    profession,
    fallback,
    color,
  }: {
    profession: Pick<Profession, "icon_path" | "icon_width" | "icon_height">;
    fallback: Component<{ class?: string }>;
    color: string;
  } = $props();

  const src = $derived(
    profession.icon_path && profession.icon_width && profession.icon_height
      ? generatedImageAsset(profession.icon_path)
      : null,
  );
</script>

<EntityIcon {src} alt="" size={32} bordered={false} {fallback} class={color} />
