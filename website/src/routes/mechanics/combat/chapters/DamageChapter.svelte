<script lang="ts">
  import { statName } from "#lib/stats.ts";
  import { ATTRIBUTE_RATES } from "#lib/calculation/attribute-rules.ts";
  import RoundedTerm from "#lib/components/RoundedTerm.svelte";
  import Chapter from "#lib/components/reference/Chapter.svelte";
  import Formula from "#lib/components/reference/Formula.svelte";

  import Topic from "#lib/components/reference/Topic.svelte";
  import {
    advantageCalculation,
    characterDamageCalculation,
    pipelineCalculation,
  } from "#lib/calculation/combat-rules.ts";
  import {
    compassionHealingBonus,
    valorDamageBonus,
  } from "#lib/calculation/virtues.ts";
  import { bonusRange, virtueHref } from "#lib/virtues/display.ts";
</script>

<Chapter id="damage">
  <Topic id="damage-pipeline">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — ordered direct-hit pipeline, including avoidance, moving damage, on-hit effects, resource gains, shields, lifetap, and critical scaling. -->
    <div class="sequence">
      <h4>Before the Hit Roll</h4>
      <ol>
        <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; TargetProjectileSkill.cs:Apply; FrontalDamageSkill.cs:Apply — the skill calculates its damage before the target's defenses. -->
        <li>
          Calculate the skill's <a
            class="reference-link"
            href="#damage-formulas"
          >
            starting damage
          </a>.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — damage to a moving player (movement.GetVelocity) increases by 10% before the avoidance roll. -->
        <li>
          Apply the <a class="reference-link" href="#combat-advantage">
            moving-player damage bonus
          </a>.
        </li>
      </ol>

      <h4>Check Whether the Hit Lands</h4>
      <ol start="3">
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — positional and moving-player adjustments precede the block, miss or resist roll, which ends an avoided hit. -->
        <!-- Source: server-scripts/Combat.cs:TryConsumeAreaEvasion,DealDamageAt — a Rogue's active Evasion avoids an area or frontal hit before the roll. -->
        <li>
          Roll to <a class="reference-link" href="#avoidance">
            block, miss or resist
          </a>, adjusted by
          <a class="reference-link" href="#combat-advantage">
            Combat Advantage
          </a>. A blocked, missed or resisted hit stops here, although a
          Paladin's
          <a class="reference-link" href="#damage-shields">
            Aura of Retribution
          </a> can still hurt the attacker. A Rogue's active Evasion avoids an area
          or frontal hit without a roll.
        </li>
      </ol>

      <h4>Adjust the Damage</h4>
      <ol start="4">
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — variance multiplies damage by a random factor from 0.9 to 1.1 and applies RoundToInt. -->
        <li>Multiply damage by a random 90% to 110%, <RoundedTerm />.</li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — the from-behind (equal lookDirection) damage bonus follows variance. -->
        <li>
          Apply the <a class="reference-link" href="#combat-advantage">
            from-behind damage bonus
          </a>.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — the level adjustment is bounded to −20–20% before its damage rounds up and is added. -->
        <li>
          Add 2% damage per level above the target, or subtract 2% per level
          below it, limiting the adjustment to −20% through +20% and rounding it
          up.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt; Database.cs:CalculateSlayerLevelForAccount — at 10% mastery or more, Slayer reduces boss or elite damage to players and pets, using the player's mastery for pets. -->
        <li>
          From 10% <a class="reference-link" href="/professions/slayer">
            Slayer
          </a> mastery, bosses and elites deal 0.1% less damage to you and your mercenaries,
          companions and familiars per 1% mastery, up to 10% less at 100%. Round the
          damage prevented up. Your mercenaries, companions and familiars use your
          mastery.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — Rampage adds 50–75% damage to monster/NPC non-spell hits below 10% Health. -->
        <li>
          A monster or NPC with <a
            class="reference-link"
            href="/skills/rampage"
          >
            Rampage
          </a> adds a random 50% to 75% damage to its non-spell hits while below 10%
          of its maximum Hit Points, rounded up.
        </li>
      </ol>

      <h4>Apply Defenses, Critical Hits and Valor</h4>
      <ol start="9">
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — defense or the resistance to the damageType reduces hit damage by 0.0005 per point. -->
        <li>
          Subtract damage prevented by <a
            class="reference-link"
            href="#mitigation"
          >
            damage reduction
          </a>.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — an eligible critical hit multiplies mitigated damage by ApplyCriticalResistToMultiplier and rounds. -->
        <li>
          Roll for a <a class="reference-link" href="#critical-hits">
            critical hit
          </a> and apply its bonus.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt; VirtueCombat.cs:ApplyValor — Valor raises the final damage to an elite or boss. -->
        <li>
          Against an elite or boss, an active <a
            class="reference-link"
            href={virtueHref("valor")}
          >
            Valor
          </a>
          blessing adds {bonusRange(valorDamageBonus)} damage, <RoundedTerm />.
        </li>
      </ol>

      <h4>Resolve On-Hit Effects, Shields and {statName("health")}</h4>
      <ol start="12">
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — a non-spell melee DamageSkill hit heals the attacker by each of the target's buffs' healOnHitPercent of the damage, rounded, before damage shields. -->
        <li>
          A non-spell melee hit on a target affected by
          <a class="reference-link" href="/skills/root">Root</a> heals the
          attacker for Root's Heal on Hit percentage of the damage, <RoundedTerm
          />. The attacker's
          <a class="reference-link" href={virtueHref("compassion")}>
            Compassion
          </a>
          blessing adds
          {bonusRange(compassionHealingBonus)} to that healing. Then the target's
          <a class="reference-link" href="#damage-shields">damage shields</a> hurt
          the attacker. Neither changes this hit's damage.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — eligible dealt and received-hit Rage is granted before Ward and Mana Shield. -->
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — a Wizard's Mystic Spark restores 35% of the damage, counting at most the victim's current Health, rounded down. -->
        <li>
          Warriors and Rogues gain <a
            class="reference-link"
            href="#rage-generation"
          >
            Rage from hits
          </a>. A Wizard's
          <a class="reference-link" href="/skills/mystic_spark">Mystic Spark</a> restores
          Mana equal to 35% of its damage, counting at most the target's current Hit
          Points, rounded down.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinPartySkill.cs:ReduceDamage; PaladinAfterglowSkill.cs:ReduceDamage — Intercession, then Afterglow, cut the hit before Ward. -->
        <li>
          Reduce the hit by the target's
          <a class="reference-link" href="/skills/intercession">
            Intercession
          </a>, then
          <a class="reference-link" href="/skills/afterglow">Afterglow</a>, each <RoundedTerm
          />.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — Ward absorbs damage before Mana Shield. -->
        <li>
          Subtract <a class="reference-link" href="#ward-and-mana-shield">
            Ward, then Mana Shield
          </a> absorption.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinGuardianSkill.cs:Protect — Hold the Line reduces a monster's DamageSkill hit, rounded, to at least 1. -->
        <li>
          If the attacker is a monster, reduce the hit by the target's
          <a class="reference-link" href="/skills/hold_the_line">
            Hold the Line
          </a>, <RoundedTerm />, to no less than 1.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt; PaladinSacrificeSkill.cs:Intercept — the Paladin loses a rounded share of a monster's hit instead of the ally. -->
        <li>
          If the attacker is a monster, move the share of an active
          <a class="reference-link" href="/skills/divine_sacrifice">
            Divine Sacrifice
          </a>
          to the Paladin, <RoundedTerm />.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — lifetap uses remaining positive damage after shields. -->
        <li>
          Calculate <a class="reference-link" href="#lifetap">lifetap</a> from the
          remaining positive damage.
        </li>
        <!-- Source: server-scripts/Combat.cs:DealDamageAt — damage after shields reaches Health unless an eligible active Parry blocks and counterattacks. -->
        <li>
          Reduce Hit Points by the remaining damage, or let an eligible active
          <a class="reference-link" href="#parry">Parry</a> block it and counterattack.
        </li>
      </ol>

      <!-- Source: server-scripts/Combat.cs:DealDamageAt — ordered direct-hit pipeline, including avoidance, moving damage, on-hit effects, resource gains, shields, lifetap, and critical scaling. -->
    </div>
    <Formula calculation={pipelineCalculation} showSteps={false} />

    <!-- Source: server-scripts/Combat.cs:DealDamageAt — Rageblow and Mana Burn bypass avoidance and mitigation but still receive random damage variation, Combat Advantage, level adjustment, critical checks, Ward and Mana Shield. -->
    <p>
      <a class="reference-link" href="/skills/rageblow">Rageblow</a> and
      <a class="reference-link" href="/skills/mana_burn">Mana Burn</a> bypass avoidance
      and damage reduction. They still receive random variance, Combat Advantage,
      level adjustment and eligible critical hits. Ward and Mana Shield still absorb
      their damage.
    </p>
  </Topic>

  <Topic id="damage-formulas">
    <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; TargetProjectileSkill.cs:Apply; FrontalDamageSkill.cs:Apply — attacks add flat skill damage, then round after a positive skill multiplier. Scrolls use only skill damage. -->
    <p>Use the Attack Power and Spell Power shown in your character window.</p>
    <div class="rounded-lg border bg-muted/40 p-4">
      <p class="font-semibold">
        Starting stat − weapon deduction + listed skill damage
      </p>
      <p class="mt-1 text-sm text-muted-foreground">
        If the skill lists a Damage %, multiply the total by that percentage, <RoundedTerm
        />.
      </p>
    </div>
    <p>
      Final Cadence, ground-marking skills, Rageblow and Mana Burn use the whole
      formula listed below. Scrolls use only their own listed damage. Each skill
      page has a calculator for its starting damage.
    </p>
    <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; TargetProjectileSkill.cs:Apply; FrontalDamageSkill.cs:Apply; FrontalProjectilesSkill.cs:Apply; AreaDamageSkill.cs:Apply; AreaObjectSpawnSkill.cs:AreaObjectSpawner.ApplyDamageToEntities; EquipmentItem.cs:ToolTip — handlers choose stats by class, handler and element; ground marks use listed damage only; weapon tooltip damage is Base Damage. -->
    <h4>Physical</h4>
    <dl class="formulas divide-y border-y text-sm leading-relaxed">
      <div>
        <dt>Physical Attacks, Including Monster Attacks</dt>
        <dd>Attack Power</dd>
      </div>
      <div>
        <dt>Player Targeted and Mercenary Bow Attacks</dt>
        <dd>
          Attack Power + {ATTRIBUTE_RATES.bowDamagePerDexterity} of Dexterity, <RoundedTerm
          />
        </dd>
      </div>
    </dl>
    <h4>Poison</h4>
    <dl class="formulas divide-y border-y text-sm leading-relaxed">
      <div>
        <dt>
          Rogue and Rogue Mercenary Targeted Attacks, and Player Rogue
          Projectile and Frontal Attacks
        </dt>
        <dd>
          Attack Power + {ATTRIBUTE_RATES.poisonDamagePerDexterity} of Dexterity,
          <RoundedTerm />
        </dd>
      </div>
      <div>
        <dt>
          Other Classes' Targeted, Projectile and Frontal-Projectile Attacks,
          Such as <a class="reference-link" href="/skills/poison_spray">
            Poison Spray
          </a>
        </dt>
        <dd>Spell Power, except Ranger frontal projectiles</dd>
      </div>
      <div>
        <dt>Monster Targeted and Projectile Attacks</dt>
        <dd>Spell Power</dd>
      </div>
      <div>
        <dt>Area Attacks</dt>
        <dd>Attack Power</dd>
      </div>
    </dl>
    <h4>Magic, Fire, Cold and Disease</h4>
    <dl class="formulas divide-y border-y text-sm leading-relaxed">
      <div>
        <dt>Spells, Including Monster Spells</dt>
        <dd>Spell Power, except Ranger frontal projectiles</dd>
      </div>
      <div>
        <dt>Magic Weapon Attacks</dt>
        <dd>Spell Power + Attack Power</dd>
      </div>
      <div>
        <dt>
          Player <a class="reference-link" href="/skills/final_cadence">
            Final Cadence
          </a>
        </dt>
        <dd>
          Listed damage × song power, <RoundedTerm />, then × (100% + Melody
          bonus),
          <RoundedTerm />
        </dd>
      </div>
      <div>
        <dt>
          Mercenary <a class="reference-link" href="/skills/final_cadence">
            Final Cadence
          </a>
        </dt>
        <dd>
          Listed damage × song power, <RoundedTerm />
        </dd>
      </div>
    </dl>
    <h4>Any Damage Type</h4>
    <dl class="formulas divide-y border-y text-sm leading-relaxed">
      <div>
        <dt>
          Ranger Frontal Projectiles, Such as
          <a class="reference-link" href="/skills/forest_guardians_aid">
            Forest Guardians Aid
          </a>
        </dt>
        <dd>
          Attack Power + {ATTRIBUTE_RATES.bowDamagePerDexterity} of Dexterity, <RoundedTerm
          />
        </dd>
      </div>
      <div>
        <dt>
          <a class="reference-link" href="#ground-area-damage">
            Ground-Marking Skills
          </a>
        </dt>
        <dd>Listed skill damage only</dd>
      </div>
    </dl>
    <h4>Resource-Based Attacks</h4>
    <dl class="formulas divide-y border-y text-sm leading-relaxed">
      <div>
        <dt>
          <a class="reference-link" href="/skills/rageblow">Rageblow</a>
        </dt>
        <dd>200% of current Rage, spending all Rage</dd>
      </div>
      <div>
        <dt>
          <a class="reference-link" href="/skills/mana_burn">Mana Burn</a>
        </dt>
        <dd>300% of current Mana, spending all Mana</dd>
      </div>
    </dl>
    <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; FrontalDamageSkill.cs:Apply; Combat.cs:DealDamageAt — magic weapon attacks combine Spell Power and Attack Power in one magic hit. -->
    <p>
      A magic weapon attack is one magic hit, so
      <a class="reference-link" href="#resistance">Magic Resist</a> reduces all
      of its damage and Armor Class does not apply. An auto attack empowered by
      a Ranger's
      <a class="reference-link" href="#wild-strike">Wild Strike</a> deals magic damage
      but keeps its own starting damage.
    </p>

    <h4>Weapon Deductions</h4>
    <p>Only subtract damage from weapons with durability remaining.</p>
    <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; TargetProjectileSkill.cs:Apply; FrontalDamageSkill.cs:Apply; FrontalProjectilesSkill.cs:Apply; EquipmentItem.cs:ToolTip — player Ranger targeted and frontal damage subtract bow Base Damage, player Rogue targeted damage subtracts half off-hand Base Damage rounded up, player bow attacks subtract the Base Damage of a main-hand weapon, each only while the weapon has durability left, and mercenaries and Ranger frontal projectiles retain weapon damage. -->
    <!-- Source: website/data/compendium.db skills.skill_type — Swift Slash is a Ranger target_damage skill and Forest Guardians Aid a Ranger frontal_projectiles skill. -->
    <dl class="formulas divide-y border-y text-sm leading-relaxed">
      <div>
        <dt>
          Player Ranger Targeted and Frontal Damage Skills, Such as
          <a class="reference-link" href="/skills/swift_slash">Swift Slash</a>
        </dt>
        <dd>Bow's Base Damage</dd>
      </div>
      <div>
        <dt>Player Rogue Targeted Damage Skills of Any Damage Type</dt>
        <dd>50% of off-hand weapon's Base Damage, rounded up</dd>
      </div>
      <div>
        <dt>Player Targeted Bow Attacks</dt>
        <dd>Main-hand weapon's Base Damage</dd>
      </div>
      <div>
        <dt>
          Ranger Frontal Projectiles, Such as
          <a class="reference-link" href="/skills/forest_guardians_aid">
            Forest Guardians Aid
          </a>, and Every Mercenary Attack
        </dt>
        <dd>
          None. Weapon damage stays in Attack Power, including a Rogue
          mercenary's full off-hand damage
        </dd>
      </div>
    </dl>
    <h4>Character Window Attack Power and Spell Power</h4>
    <!-- Source: server-scripts/Combat.cs:damage,magicDamage; Strength.cs:GetDamageBonus; Intelligence.cs:GetMagicDamageBonus — percentage damage applies to the full flat stat; only the Intelligence addition and percentage addition round, not the flat-stat sum. -->
    <Formula calculation={characterDamageCalculation} />
  </Topic>

  <Topic id="critical-hits">
    <!-- Source: server-scripts/Combat.cs:ApplyCriticalResistToMultiplier,criticalResist,DealDamageAt — normal critical hits add 50% damage scaled by one minus target Critical Resist bounded to 0–100%, then round the full hit. -->
    <p>
      A critical hit adds 50% damage after damage reduction. Multiply that extra
      damage by 100% minus the target's Critical Resist, limited to 0% through
      100%.
    </p>
    <p>The final critical damage is <RoundedTerm />.</p>
    <!-- Source: server-scripts/Combat.cs:criticalChance,DealDamageAt — critical rolls require more than 3 mitigated damage, use Critical Strike capped at 70%, and skip monster AreaDamageSkill hits. -->
    <ul>
      <li>The chance is the attacker's Critical Strike, up to 70%.</li>
      <li>Critical checks require more than 3 damage after reduction.</li>
      <li>Monster area damage skills skip the critical check.</li>
    </ul>
    <!-- Source: server-scripts/Combat.cs:criticalChance,DealDamageAt; Player.cs:isRadiantAetherActivated,TryConsumeRadiantAether — Critical Chance caps at 70%, interrupted gathering actions add 75 percentage points, and non-auto critical hits roll 15% to consume Radiant Aether from the first 24 inventory slots. -->
    <p>
      A hit that interrupts fishing, gathering, mining, digging or opening adds
      75% to the critical chance after the 70% cap.
    </p>
    <p>
      Carrying <a class="reference-link" href="/items/radiant_aether">
        Radiant Aether
      </a> in your first 24 inventory slots gives each critical hit from a skill other
      than an auto attack a 15% chance to consume one. That hit adds 200% extra damage
      instead of 50%, before Critical Resist reduces the bonus.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — a killing hit or damage shield on a player first rolls the same 15% Radiant Aether chance and restores full Health on success. -->
    <p>
      Damage from a hit or a damage shield that would kill you has a 15% chance
      to consume one Radiant Aether from those slots and restore your Hit Points
      to full instead.
    </p>
  </Topic>

  <Topic id="combat-advantage">
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — only TargetDamageSkill and TargetProjectileSkill gain positional advantage when look directions match. -->
    <p>
      Single-target attacks, including targeted skills, targeted projectiles and
      auto attacks, gain from-behind advantage when attacker and target face the
      same direction. Hits on a moving player also gain an advantage.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — targeted damage and projectile skills gain advantage when both look directions match; resist chance is multiplied by 0.8, and damage gains 10% rounded up plus 1. -->
    <Formula calculation={advantageCalculation} />
    <!-- Source: server-scripts/Combat.cs:DealDamageAt — against a moving player, stunChance gains Clamp(0.1 − 0.01 × level difference, 0.01, 0.1), capped at 1, and stunTime is at least 0.5 seconds. -->
    <p>
      While you move, physical hits from attackers above level 5 add 10% to
      their stun chance, minus 1% for each level you are above the attacker, but
      at least 1%. The total chance cannot exceed 100%, and the stun lasts at
      least 0.5 seconds.
    </p>
    <!-- Source: server-scripts/Combat.cs:DealDamageAt; PlayerSkills.cs:CmdUse — Fishing, Gathering, Mining, Digging and Opening occupy slots 19,22,23,26,27; hitting those casts cancels them and grants damage advantage plus 75 percentage points of Critical Chance. -->
    <p>
      A hit on a player who is fishing, gathering, mining, digging or opening
      something cancels that action and adds the from-behind damage bonus. It
      also gains <a class="reference-link" href="#critical-hits">
        75% critical chance
      </a>. Avoidance still follows the attack's position and the target's
      movement.
    </p>
  </Topic>

  <Topic id="weapon-on-hit-effects">
    <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; ProjectileSkillEffect.cs:FixedUpdate — weapon effects roll before the hit; broken weapons and spell-cast effects are excluded, and Rogue off-hand chance is halved. -->
    <p>
      Each melee or bow auto attack rolls the weapon's listed on-hit chance,
      even when the attack then misses.
    </p>
    <ul>
      <li>A broken weapon never triggers its effect.</li>
      <li>
        A Rogue's off-hand weapon triggers its effect at half the listed chance.
      </li>
      <!-- Source: server-scripts/Skills.cs:ApplyFinishedCast,TrySpellCastWeaponProc; PlayerSkills.cs:UpdateChannel; NecromancerMercenarySkills.cs:UpdateCast — a main-hand weapon flagged procOnSpellCast rolls once after a damage spell or damage-over-time debuff spell finishes, or after a channel's last pulse, and never on auto attacks. -->
      <li>
        A main-hand weapon with a spell-cast effect rolls its chance once when
        you finish a damaging spell or the last pulse of a channel, and never on
        auto attacks.
      </li>
      <!-- Source: server-scripts/Skills.cs:TrySpellCastWeaponProc; WeaponItem.cs:procOnDirectHeal; TargetHealSkill.cs:GetDirectHealTarget — a spell-cast weapon flagged procOnDirectHeal rolls after a single-target heal that restores health instead of after damage spells, and buffs the living healed player or non-familiar pet. -->
      <li>
        A main-hand weapon with a heal effect rolls its chance instead when you
        finish a direct heal, and gives its effect to the healed target.
      </li>
    </ul>
  </Topic>

  <Topic id="ground-area-damage">
    <!-- Source: server-scripts/AreaObjectSpawnSkill.cs:AreaObjectSpawner.ApplyDamageToEntities — damage is halved and rounded for any Pet target, while players receive the listed damage. -->
    <p>
      Skills that mark a danger zone before dealing damage hit mercenaries,
      companions and familiars for half their listed damage, <RoundedTerm />.
      Players take the listed damage.
    </p>
  </Topic>
</Chapter>

<style>
  .formulas > div {
    display: grid;
    gap: 0.25rem;
    padding: 0.75rem 0;
  }
  @media (min-width: 40rem) {
    .formulas > div {
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
    }
  }
  .formulas dt {
    color: var(--muted-foreground);
  }
  .formulas dd {
    font-weight: 500;
    color: var(--foreground);
  }

  .sequence {
    padding-left: 0.75rem;
  }
  .sequence h4 {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-left: -0.5rem;
  }
  .sequence h4::before {
    content: "";
    width: 1rem;
    height: 1rem;
    flex: none;
    border-radius: 50%;
    border: 3px solid var(--card);
    background: var(--brand-gold);
    box-shadow: 0 0 0 1px var(--border);
  }
  .sequence ol {
    border-left: 1px solid var(--border);
    padding: 1rem 0 0.75rem 2.75rem;
    max-width: 72ch;
    list-style: decimal;
    font-variant-numeric: tabular-nums;
  }
  .sequence li {
    padding-left: 0.25rem;
  }
  .sequence li + li {
    margin-top: 0.65rem;
  }
</style>
