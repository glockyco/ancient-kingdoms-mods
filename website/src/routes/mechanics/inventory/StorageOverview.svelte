<script lang="ts">
  import Backpack from "@lucide/svelte/icons/backpack";
  import Landmark from "@lucide/svelte/icons/landmark";
  import House from "@lucide/svelte/icons/house";
  import {
    baseSlots,
    bagSlots,
    maximumBagSpace,
    bankTabs,
    bankTabSize,
  } from "#lib/inventory/capacity.ts";
  import { HOUSE_CHEST_SLOT_RANGES } from "#lib/inventory/house-chests.ts";
  import type { BackpackListItem } from "./+page.server";
  let { backpacks }: { backpacks: BackpackListItem[] } = $props();
  const sections = [...HOUSE_CHEST_SLOT_RANGES.values()];
  const chestSize = sections.reduce(
    (sum, [start, end]) => sum + end - start + 1,
    0,
  );
  const rows = $derived([
    {
      icon: Backpack,
      name: "Inventory",
      id: "backpacks",
      scope: "Character",
      color: "bg-amber-600 dark:bg-amber-300",
      slots: baseSlots + maximumBagSpace(backpacks),
      description: `${baseSlots} base slots plus up to ${bagSlots} backpacks. Each Unique bag can be equipped once.`,
    },
    {
      icon: Landmark,
      name: "Bank",
      id: "bank",
      scope: "Character",
      color: "bg-blue-600 dark:bg-blue-400",
      slots: bankTabs[bankTabs.length - 1].totalSlots,
      description: `${bankTabs.length} tabs of ${bankTabSize} slots. Gold goes into a separate account vault.`,
    },
    {
      icon: House,
      name: "House chests",
      id: "house-chests",
      scope: "Account",
      color: "bg-emerald-600 dark:bg-emerald-400",
      slots: chestSize,
      description: `${sections.length} chest types on the server where you own the house. Duplicate chests share the same slots.`,
    },
  ]);
  const largest = $derived(Math.max(...rows.map((r) => r.slots)));
</script>

<div class="divide-y rounded-xl border bg-muted/15 px-5">
  {#each rows as row (row.id)}
    {@const Icon = row.icon}
    <div
      class="grid items-center gap-3 py-5 md:grid-cols-[11rem_1fr_18rem] md:gap-6"
    >
      <div class="flex items-center gap-3">
        <Icon class="size-5 text-muted-foreground" /><a
          class="reference-link font-medium"
          href="#{row.id}"
        >
          {row.name}
        </a><span class="ml-auto text-sm text-muted-foreground md:hidden">
          {row.scope}
        </span>
      </div>
      <div class="space-y-2">
        <div class="flex items-baseline justify-between">
          <span>
            <strong class="text-2xl tabular-nums">{row.slots}</strong>
            <span class="text-sm">slots max.</span>
          </span><span class="hidden text-sm text-muted-foreground md:inline">
            {row.scope}
          </span>
        </div>
        <div
          aria-hidden="true"
          class="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            class="h-full rounded-full {row.color}"
            style:width={(row.slots / largest) * 100 + "%"}
          ></div>
        </div>
      </div>
      <p class="text-sm leading-relaxed text-muted-foreground">
        {row.description}
      </p>
    </div>
  {/each}
</div>
<p class="text-sm text-muted-foreground">
  Each character also has 16 equipment slots, one mount slot and separate key
  storage. These don’t use bag space.
</p>
