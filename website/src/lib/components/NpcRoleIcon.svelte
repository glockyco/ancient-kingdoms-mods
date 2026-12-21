<script lang="ts" module>
  import type { RoleCategory } from "#lib/utils/roles.ts";
  import Scroll from "@lucide/svelte/icons/scroll";
  import ShoppingBag from "@lucide/svelte/icons/shopping-bag";
  import Wrench from "@lucide/svelte/icons/wrench";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Shield from "@lucide/svelte/icons/shield";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Compass from "@lucide/svelte/icons/compass";

  const presentation = {
    quest: { icon: Scroll, tone: "text-orange-700 dark:text-orange-400" },
    merchant: { icon: ShoppingBag, tone: "text-green-700 dark:text-green-400" },
    service: { icon: Wrench, tone: "text-blue-700 dark:text-blue-400" },
    special: { icon: Sparkles, tone: "text-purple-700 dark:text-purple-400" },
    combat: { icon: Shield, tone: "text-red-700 dark:text-red-400" },
    renewal: { icon: RefreshCw, tone: "text-teal-700 dark:text-teal-400" },
    travel: { icon: Compass, tone: "text-cyan-700 dark:text-cyan-400" },
  } satisfies Record<RoleCategory, { icon: typeof Scroll; tone: string }>;
</script>

<script lang="ts">
  import { ICON_BADGE } from "#lib/styles/badge.ts";
  let {
    category,
    sizeClass = ICON_BADGE.iconSize,
  }: { category: RoleCategory; sizeClass?: string } = $props();
  const Icon = $derived(presentation[category].icon);
</script>

<Icon class="{sizeClass} {presentation[category].tone}" aria-hidden="true" />
