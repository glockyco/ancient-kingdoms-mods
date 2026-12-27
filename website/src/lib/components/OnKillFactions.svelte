<script lang="ts">
  import type {
    KillReputationDirection,
    KillReputationEffect,
  } from "#lib/utils/killReputation.ts";
  import FactionLink from "#lib/components/FactionLink.svelte";
  import { virtueHref } from "#lib/virtues/display.ts";

  interface Props {
    /** Reputation changes applied when the entity is killed */
    effects: KillReputationEffect[];
    /** Faction display name to route id, from `getFactionIdsByName()`. */
    factionIds: Record<string, string>;
  }

  let { effects, factionIds }: Props = $props();

  const sign: Record<KillReputationDirection, string> = {
    improve: "+",
    decrease: "-",
  };
  const cls: Record<KillReputationDirection, string> = {
    improve: "text-positive",
    decrease: "text-negative",
  };

  function where({ zones, someSpawns }: KillReputationEffect) {
    if (zones) return ` (${zones.join(", ")})`;
    return someSpawns ? " (some spawns)" : "";
  }

  const gainsReputation = $derived(
    effects.some((effect) => effect.direction === "improve"),
  );
</script>

{#if effects.length > 0}
  <span>
    On Kill: {#each effects as effect, i (i)}{i > 0 ? ", " : ""}<span
        class={cls[effect.direction]}
      >
        {sign[effect.direction]}{effect.amount}
      </span>
      {#each effect.factions as faction, j (faction)}{j > 0
          ? " / "
          : ""}<FactionLink
          name={faction}
          id={factionIds[faction]}
        />{/each}{where(effect)}{/each}{gainsReputation
      ? " "
      : ""}{#if gainsReputation}
      <!-- Source: server-scripts/Player.cs:ApplyVirtueFactionGain — Honesty raises positive gains only. -->
      <span>
        (more with <a href={virtueHref("honesty")} class="reference-link">
          Honesty
        </a>)
      </span>{/if}
  </span>
{/if}
