<script lang="ts" module>
  import {
    getQuestTypeConfig,
    type QuestDisplayType,
  } from "#lib/utils/quests.ts";
  import Skull from "@lucide/svelte/icons/skull";
  import Leaf from "@lucide/svelte/icons/leaf";
  import Package from "@lucide/svelte/icons/package";
  import Backpack from "@lucide/svelte/icons/backpack";
  import Search from "@lucide/svelte/icons/search";
  import Compass from "@lucide/svelte/icons/compass";
  import Shirt from "@lucide/svelte/icons/shirt";
  import FlaskConical from "@lucide/svelte/icons/flask-conical";
  import CircleHelp from "@lucide/svelte/icons/circle-help";

  const icons = {
    Kill: Skull,
    Gather: Leaf,
    Have: Backpack,
    Deliver: Package,
    Find: Search,
    Discover: Compass,
    Equip: Shirt,
    Brew: FlaskConical,
  } satisfies Record<QuestDisplayType, typeof Skull>;
</script>

<script lang="ts">
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  let { type }: { type: string } = $props();
  const config = $derived(getQuestTypeConfig(type));
  const Icon = $derived(config ? icons[config.type] : CircleHelp);
</script>

<Icon
  aria-hidden="true"
  class="{ICON_BADGE.iconSize} shrink-0 {config?.iconColor ??
    'text-muted-foreground'}"
/>
