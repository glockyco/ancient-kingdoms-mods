<script lang="ts">
  import Skull from "@lucide/svelte/icons/skull";
  import User from "@lucide/svelte/icons/user";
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
  fallback={domain === "monster" ? Skull : User}
  size={32}
/>
