<script lang="ts">
  import { compassionHealingBonus } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";
  import { formatPercent, formatNumber } from "#lib/utils/format.ts";
  import { EXAMPLE_HIT, lifetapFromHit } from "#lib/skills/worked-examples.ts";
  import * as fmt from "#lib/calculation/format.ts";
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

{#if skill.lifetap_percent}
  {@const share = skill.lifetap_percent}
  <!-- Source: server-scripts/Combat.cs:1395-1411 — lifetap heals FloorToInt(share × damage after Ward and Mana Shield × (1 + summed bonuses)); overkill counts. -->
  <div class="space-y-1">
    <h3 class="font-semibold">Lifetap</h3>
    <p class="text-muted-foreground">
      Heals the attacker for {formatPercent(
        fmt.atRank(share, skill.max_level),
        { decimals: 2, preserveNonzero: true },
      )} of each hit's damage after the target's defenses, Ward and
      <a
        href="/skills/mana_shield"
        class="text-blue-600 dark:text-blue-400 hover:underline"
      >
        Mana Shield
      </a>, rounded down, so a {formatNumber(EXAMPLE_HIT)}-damage hit heals {formatNumber(
        lifetapFromHit(share, skill.max_level),
      )}{fmt.scalesWithRank(share, skill.max_level)
        ? ` at rank ${skill.max_level}`
        : ""}. {fmt.describeRankGrowth(share, skill.max_level, (value) =>
        formatPercent(value, { decimals: 2, preserveNonzero: true }),
      )} Damage beyond the target's remaining Hit Points still counts. Lifetap healing
      bonuses, such as
      <a
        href="/skills/lich_shroud"
        class="text-blue-600 dark:text-blue-400 hover:underline"
      >
        Lich Shroud
      </a>'s, multiply the healing. See
      <a
        class="text-blue-600 dark:text-blue-400 hover:underline"
        href="/mechanics/combat#lifetap"
      >
        lifetap
      </a>. The attacker's
      <a
        href={virtueHref("compassion")}
        class="text-blue-600 dark:text-blue-400 hover:underline"
      >
        Compassion
      </a>
      blessing adds {bonusRange(compassionHealingBonus)} to the healing.
    </p>
  </div>
{/if}
