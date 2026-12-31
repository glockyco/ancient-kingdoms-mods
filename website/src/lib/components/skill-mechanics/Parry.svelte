<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { parryDamage } from "#lib/calculation/combat.ts";
  import { valorDamageBonus } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";
  import RoundingDefinition from "#lib/components/RoundingDefinition.svelte";
  import { formatLinear } from "#lib/skills/skill-format.ts";
  import { getMechanicsContext } from "./context";
  import { formatNumber } from "#lib/utils/format.ts";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<!-- Source: server-scripts/Combat.cs:isParry,DealDamageAt — the cast blocks Health damage from the selected target's single-target physical melee hit; counter is round(remaining damage × 0.5), clamped 1–5,000. -->
<div class="space-y-1">
  <h3 class="font-semibold">
    <a href="/mechanics/combat#parry" class="reference-link"> Parry </a>
  </h3>
  <p class="text-muted-foreground">
    <span class="block">
      While you cast Parry ({formatLinear(skill.cast_time, "s")}), a
      single-target physical melee hit from your selected target deals you no
      Hit Points damage.
    </span>
    <span class="block">
      You counter for half the damage left after Armor Class, Ward and Mana
      Shield, rounded, from 1 to {formatNumber(5000)}. A 400-damage hit returns
      {formatNumber(parryDamage(400))}. Fully absorbed hits do not trigger it.
    </span>
    <span class="block">
      Against an elite or boss, your
      <a href={virtueHref("valor")} class="reference-link"> Valor </a>
      blessing adds {bonusRange(valorDamageBonus)} to the counter.
    </span>
  </p>
  <RoundingDefinition />
  <SeeAlso links={[{ href: "/mechanics/combat#parry", label: "Parry" }]} />
</div>
