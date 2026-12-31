<script lang="ts">
  import { valorDamageBonus } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";
  import Chapter from "#lib/components/reference/Chapter.svelte";
  import Formula from "#lib/components/reference/Formula.svelte";
  import RefTable from "#lib/components/reference/RefTable.svelte";
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import Topic from "#lib/components/reference/Topic.svelte";
  import VariantPicker from "#lib/components/reference/VariantPicker.svelte";
  import {
    DEFENSE_RATES,
    avoidanceCalculation,
    mitigate,
    mitigationCalculation,
  } from "#lib/calculation/combat.ts";
  import { formatPercent } from "#lib/calculation/format.ts";
  import {
    COLD_RESIST,
    DEFENSE,
    DISEASE_RESIST,
    FIRE_RESIST,
    MAGIC_RESIST,
    POISON_RESIST,
  } from "#lib/calculation/inputs.ts";
  import { statName } from "#lib/stats.ts";
  import { retributionWisdomShare } from "#lib/skills/paladin-rules.ts";

  let { penetration }: { penetration: import("svelte").Snippet } = $props();
  const DEFENSE_STATS = [
    { input: DEFENSE, id: "armor_class" },
    { input: MAGIC_RESIST, id: "magic_resist" },
    { input: FIRE_RESIST, id: "fire_resist" },
    { input: COLD_RESIST, id: "cold_resist" },
    { input: POISON_RESIST, id: "poison_resist" },
    { input: DISEASE_RESIST, id: "disease_resist" },
  ] as const;
  let defenseStatKey = $state(DEFENSE.key);
  const defenseStat = $derived(
    DEFENSE_STATS.find((stat) => stat.input.key === defenseStatKey) ??
      DEFENSE_STATS[0],
  );
  let hitType = $state<"physical" | "other">("physical");
  const reduction = (resist: number) =>
    formatPercent(mitigate(1, resist).share);
</script>

<Chapter id="defense">
  <Topic id="resistance">
    <p>
      Armor Class and Block Chance defend against physical damage. Each other
      damage type has a resist: Magic Resist against magic, Fire Resist against
      fire, and so on.
    </p>
    <!-- Source: server-scripts/Combat.cs:blockChance,GetProbResistMeleeDamage,GetProbResistMagic,DealDamageAt — physical hits roll Block Chance, other hits their matching resist, and the matching stat reduces the damage. -->
    <!-- Source: server-scripts/TargetDebuffSkill.cs:Apply; Combat.cs:GetProbResistMeleeDebuff — physical debuffs land against Armor Class, other typed debuffs against their matching resist, and untyped debuffs skip the roll. -->
    <!-- Source: server-scripts/Skills.cs:GetFinalDamageDoT — physical ticks meet Armor Class, typed ticks their matching resist, and untyped ticks Magic Resist. -->
    <RefTable caption="Defense Against Each Damage Type">
      <thead>
        <tr>
          <th scope="col"><span class="sr-only">Defense</span></th>
          <th scope="col">Physical</th>
          <th scope="col">Magic, Fire, Cold, Poison and Disease</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Avoiding a Hit</th>
          <td>{statName("block_chance")}</td>
          <td>Matching resist</td>
        </tr>
        <tr>
          <th scope="row">Reducing a Hit</th>
          <td>{statName("armor_class")}</td>
          <td>Matching resist</td>
        </tr>
        <tr>
          <th scope="row">Resisting a Debuff</th>
          <td>{statName("armor_class")}</td>
          <td>Matching resist</td>
        </tr>
        <tr>
          <th scope="row">Reducing Damage over Time</th>
          <td>{statName("armor_class")}</td>
          <td>Matching resist</td>
        </tr>
      </tbody>
    </RefTable>
    <p>
      Debuffs without a damage type cannot be resisted, and their damage over
      time is reduced by Magic Resist.
    </p>
    <SeeAlso
      links={[
        { href: "#avoidance", label: "Block, Miss and Resist" },
        { href: "#mitigation", label: "Damage Reduction" },
        { href: "#debuff-landing", label: "Landing a Debuff" },
      ]}
    />
  </Topic>

  <Topic id="avoidance">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt: any avoided hit skips damage, stun, fear and knockback. -->
    <p>
      Block Chance lets you block or avoid physical hits. Magic Resist, Fire
      Resist and the other resists let you avoid hits of their damage type. Each
      hit gets one roll. Avoiding it also prevents its stun, fear and knockback.
    </p>
    <VariantPicker
      label="Hit Type"
      options={[
        { value: "physical", label: "Physical" },
        { value: "other", label: "Magic, Fire, Cold, Poison and Disease" },
      ]}
      bind:value={hitType}
    />
    {#key hitType}
      <Formula calculation={avoidanceCalculation(hitType === "physical")} />
    {/key}
    <!-- Source: server-scripts/Combat.cs:blockChance,GetProbResistMeleeDamage,GetProbResistMagic — the roll reads the target's Block Chance or matching resist, so a player's own hits face the monster's values. -->
    <p>
      Your hits roll against the monster's Block Chance and resists, listed on
      its page.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — the from-behind and moving-player adjustments apply after the 0–90% bounds of GetProbResist*. -->
    <p>
      <a href="#combat-advantage">Combat Advantage</a> then lowers the chance for
      attacks from behind and for hits on a moving player.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — returning-home monsters evade incoming hits. -->
    <p>A monster returning home after a chase avoids every hit.</p>
    <!-- Source: server-scripts/Combat.cs:TryConsumeAreaEvasion,DealDamageAt — a living player Rogue's active Evasion avoids the next damaging area or frontal hit and ends. -->
    <p>
      A Rogue's active <a href="/skills/evasion">Evasion</a> avoids the next area
      or frontal attack that would deal damage, and that attack ends Evasion.
    </p>
    <SeeAlso
      links={[
        {
          href: "/mechanics/monster-spawns#leashing",
          label: "Chase Limits and Resets",
        },
      ]}
    />
  </Topic>

  <Topic id="mitigation">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — stat reduction is clamped to 0–90% before prevented damage rounds up. -->
    <p>
      Armor Class reduces physical damage by {DEFENSE_RATES.reductionPerPoint} per
      point, and each resist does the same for its damage type. 400 Fire Resist cuts
      fire damage by {reduction(400)}, and 499 cuts it by {reduction(499)}. The
      reduction stops at {DEFENSE_RATES.maxReduction}, which takes
      {DEFENSE_RATES.pointsForMaxReduction} points.
    </p>
    <VariantPicker
      label="Your Stat"
      options={DEFENSE_STATS.map((stat) => ({
        value: stat.input.key,
        label: stat.input.label,
      }))}
      bind:value={defenseStatKey}
    />
    {#key defenseStatKey}
      <Formula
        calculation={mitigationCalculation(defenseStat.input, defenseStat.id)}
      />
    {/key}
    <SeeAlso
      links={[
        {
          href: "#avoidance",
          label: "Block, Miss and Resist, for the Chance to Avoid the Hit",
        },
      ]}
    />
  </Topic>

  <Topic id="armor-penetration">{@render penetration()}</Topic>

  <Topic id="ward-and-mana-shield">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — Intercession and Afterglow reduce a hit, then Ward absorbs; Mana Shield spends Mana one-for-one and removes its buff when damage exceeds remaining Mana. -->
    <!-- Source: server-scripts/Skills.cs:AbsorbWithWards — AbsorbWithWards takes tick damage from the ward pool and passes the excess. -->
    <p>
      Damage that gets past avoidance and reduction is absorbed by a ward first,
      then by Mana Shield. Paladin skills can reduce the damage before that, and
      reduce or share what is left afterwards. Only the rest reduces Hit Points.
    </p>
    <ul>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinPartySkill.cs:ReduceDamage; PaladinAfterglowSkill.cs:ReduceDamage — both cut the hit of a DamageSkill before Ward, Intercession first. -->
      <li>
        <a href="/skills/intercession">Intercession</a>, then
        <a href="/skills/afterglow">Afterglow</a>, reduce direct hits before a
        ward absorbs them. Damage-over-time ticks ignore both.
      </li>
      <li>
        A ward absorbs hits and damage-over-time ticks until its pool is empty.
        Damage beyond what is left passes through.
      </li>
      <li>
        <a href="/skills/mana_shield">Mana Shield</a> spends 1 Mana per point of the
        remaining hit. When the hit is larger than your Mana, the shield ends and
        the rest reaches your Hit Points. Ticks pass through Mana Shield.
      </li>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinGuardianSkill.cs:Protect — Hold the Line cuts a monster's direct hit after Mana Shield. -->
      <li>
        <a href="/skills/hold_the_line">Hold the Line</a> then reduces a monster's
        direct hit by its listed percentage. Damage-over-time ticks ignore it.
      </li>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinSacrificeSkill.cs:Intercept,InterceptDebuff; Skills.cs:GetBuffHealthRecoveryBonus — the Paladin loses the share instead of the ally, for direct hits and most monster ticks, and keeps a tenth of its maximum Health. -->
      <li>
        <a href="/skills/divine_sacrifice">Divine Sacrifice</a> moves a share of the
        rest from an ally to the Paladin, for direct hits and most damage over time
        from monsters. It cannot take the Paladin below 10% of maximum Hit Points.
      </li>
      <!-- Source: server-scripts/Health.cs:ApplyDamage; Combat.cs:DealDamageAt; PlayerSkills.cs:HasDivineFavor,TriggerDivineFavor — Divine Favor catches lethal damage of any kind and goes before the virtue of Radiant Aether. -->
      <li>
        <a href="/skills/divine_favor">Divine Favor</a> catches the next damage that
        would kill the Paladin, restores all Hit Points and ends.
      </li>
    </ul>
    <SeeAlso
      links={[
        { href: "#buffs", label: "Buff Strength for Ward Capacity" },
        { href: "#damage-pipeline", label: "Damage Steps" },
        { href: "#conviction", label: "Conviction" },
      ]}
    />
  </Topic>

  <Topic id="damage-shields">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — non-spell TargetDamageSkill with base cast range below 1.5 triggers damage shields, except weapon procs and scrolls; each shield mitigates separately, then the summed whole-number damage varies within a rounded-up 10% limit. -->
    <p>
      Your damage shields hurt attackers who hit you with a non-spell,
      single-target skill whose base range is below 1.5 yd. Weapon on-hit
      effects and scrolls do not trigger them.
    </p>
    <ul>
      <li>
        The attacker's Armor Class or resist reduces each shield's damage, as in <a
          href="#mitigation"
        >
          Damage Reduction
        </a>. Shields without a damage type deal full damage.
      </li>
      <li>
        The shields' combined damage varies randomly by up to 10% either way.
        The variation limit rounds up: a 95-damage total deals 85 to 105.
      </li>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinAuraSkill.cs:Power,WisdomBonus,ReflectedDamage — Retribution adds a share of the Paladin's Wisdom, and the attacker's Magic Resist counts 75% against a player's aura. -->
      <li>
        <a href="/skills/aura_of_retribution">Aura of Retribution</a> adds magic
        damage to the shields of everyone it reaches: its listed damage plus {formatPercent(
          retributionWisdomShare(false),
        )} of the Paladin's Wisdom. Only 75% of the attacker's Magic Resist counts
        against it.
      </li>
      <!-- Source: server-scripts/PaladinAuraSkill.cs:WisdomBonus,ReflectedDamage. -->
      <li>
        A
        <a href="/skills/mercenary_aura_of_retribution">
          Paladin mercenary's Aura of Retribution
        </a>
        adds {formatPercent(retributionWisdomShare(true))} of the mercenary's Wisdom,
        and all of the attacker's Magic Resist counts.
      </li>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt — an avoided physical melee hit triggers only a player's Retribution, and only while the target has a usable shield. -->
      <li>
        Damage shields need a hit that lands. Only a player's Aura of
        Retribution also hurts an attacker whose physical attack is blocked or
        misses, if the target has a usable shield.
      </li>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; Skills.cs:AbsorbWithWards — Mana Shield absorbs direct hits after Ward and ends only when remaining damage exceeds current Mana; ticks and Damage Shield bypass it. -->
      <li>Damage shield damage passes through Mana Shield.</li>
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; VirtueCombat.cs:ApplyValor — Valor raises shield damage to an elite or boss after the variation. -->
      <li>
        When the attacker is an elite or boss, an active
        <a href={virtueHref("valor")}>Valor</a> blessing adds
        {bonusRange(valorDamageBonus)} to that damage, rounded.
      </li>
    </ul>
  </Topic>
</Chapter>
