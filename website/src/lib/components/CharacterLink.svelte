<script lang="ts">
  import EntityLink from "#lib/components/EntityLink.svelte";

  let {
    domain,
    id,
    name,
    portraits,
  }: {
    domain: "npc" | "monster";
    id: string;
    name: string;
    portraits: Record<string, string | null>;
  } = $props();
</script>

<EntityLink
  href={domain === "monster" ? "/monsters/" + id : "/npcs/" + id}
  {domain}
  {name}
  variant="reference"
  entityId={id}
  imageKind="primary"
  imageAvailable={portraits[id]}
  fallback={domain === "monster" ? "monster" : "npc"}
  size={32}
/>
