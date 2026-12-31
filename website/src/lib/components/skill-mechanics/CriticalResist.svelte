<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { statName, formatStat } from "#lib/stats.ts";
  import { ATTRIBUTE_RATES } from "#lib/calculation/attribute-rules.ts";
  import { atRank } from "#lib/calculation/format.ts";
  import { getMechanicsContext } from "./context";
  import { honorCriticalResistBonus } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
  const amount = $derived(
    atRank(skill.critical_resist_bonus!, skill.max_level),
  );
</script>

<!-- Source: server-scripts/Combat.cs:criticalResist,ApplyCriticalResistToMultiplier,DealDamageAt; Dexterity.cs:GetCriticalResistBonus — criticalResist is clamped from 0 to 1 and reduces the bonus damage of a critical hit. -->
<div class="space-y-1">
  <h3 class="font-semibold">{statName("critical_resist")}</h3>
  <p class="text-muted-foreground">
    <span class="block">
      The affected character receives {formatStat("critical_resist", amount)}
      Critical Resist at rank {skill.max_level}{skill.scales_with_charisma
        ? ", before Charisma scaling"
        : ""}, which reduces the extra damage from critical hits.
    </span>
    <span class="block">
      At 100% Critical Resist, a critical hit deals the same damage as an
      ordinary hit.
    </span>
    <span class="block">
      Each point of Dexterity above 0 adds {ATTRIBUTE_RATES.criticalResistPerDexterity}
      Critical Resist.
    </span>
    <span class="block">
      Gear and buffs can add more, up to a total of 100%.
    </span>
    <span class="block">
      An active <a class="reference-link" href={virtueHref("honor")}> Honor </a>
      blessing adds {bonusRange(honorCriticalResistBonus)}.
    </span>
  </p>
  <SeeAlso
    links={[
      { href: "/mechanics/combat#critical-hits", label: "Critical Hits" },
    ]}
  />
</div>
