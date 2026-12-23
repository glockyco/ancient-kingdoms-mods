<script lang="ts">
  import { onMount } from "svelte";
  type Setup = { skill: number; tool: string | null; gear: string[] };
  let {
    profession,
    skill = $bindable(),
    tool = null,
    gear = [],
    apply = () => true,
  }: {
    profession: "mining" | "fishing" | "herbalism";
    skill: number;
    tool?: string | null;
    gear?: string[];
    apply?: (setup: Setup) => boolean;
  } = $props();
  const key = $derived("gathering:v1:" + profession);
  const current = $derived(
    JSON.stringify({ skill, tool, gear: [...gear].sort() }),
  );
  let saved = $state<string | null>(null);
  let message = $state("");
  function restore() {
    if (saved === null) return;
    try {
      const setup = JSON.parse(saved);
      if (
        !Number.isInteger(setup.skill) ||
        setup.skill < 0 ||
        setup.skill > 100 ||
        (tool === null
          ? setup.tool !== null
          : typeof setup.tool !== "string") ||
        !Array.isArray(setup.gear) ||
        !setup.gear.every((id: unknown) => typeof id === "string") ||
        new Set(setup.gear).size !== setup.gear.length ||
        (profession !== "fishing" && setup.gear.length) ||
        !apply(setup)
      ) {
        message =
          "Saved setup unavailable. Save your current setup or forget the old one.";
        return;
      }
      skill = setup.skill;
      message = "";
    } catch {
      message = "Unable to read this setup. Save again or forget it.";
    }
  }
  onMount(() => {
    try {
      saved = localStorage.getItem(key);
      restore();
    } catch {
      message = "Storage unavailable. Changes last only on this page.";
    }
  });
  function store(value: string | null) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      saved = value;
      message = value === null ? "Saved setup removed." : "";
    } catch {
      message =
        "Your browser blocked the change. The saved setup may be unchanged.";
    }
  }
</script>

<div class="js-only border-t pt-2 text-sm">
  <div class="flex flex-wrap items-center gap-x-4">
    {#if saved === current}<span class="text-muted-foreground" role="status">
        Saved on this device
      </span>
    {:else}<button
        type="button"
        class="min-h-11 reference-link"
        onclick={() => store(current)}
      >
        {saved === null ? "Save on this device" : "Update saved setup"}
      </button>
      {#if saved !== null}<button
          type="button"
          class="min-h-11 reference-link"
          onclick={restore}
        >
          Restore
        </button>{/if}
    {/if}
    {#if saved !== null}<button
        type="button"
        class="min-h-11 reference-link"
        onclick={() => store(null)}
      >
        Forget
      </button>{/if}
  </div>
  <p class="text-muted-foreground" role="status">
    {message ||
      (profession === "fishing"
        ? "Saves skill, rod and costume."
        : profession === "mining"
          ? "Saves skill and pickaxe."
          : "Saves Herbalism skill.")}
  </p>
</div>
