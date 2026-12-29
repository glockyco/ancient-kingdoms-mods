<script lang="ts">
  import Chapter from "#lib/components/reference/Chapter.svelte";
  import Formula from "#lib/components/reference/Formula.svelte";
  import { threatCalculation } from "#lib/calculation/combat-rules.ts";
</script>

<Chapter id="threat">
  <!-- Source: server-scripts/Combat.cs:DealDamageAt — hit threat adds the skill threat in full to damage and control threat capped at the victim's current Health. -->
  <p>
    A hit adds the skill's threat. Starting damage, stun and fear add threat up
    to the target's current Hit&nbsp;Points.
  </p>
  <!-- Source: server-scripts/Combat.cs:DealDamageAt — the monster's threat list (aggroList) is updated before the avoidance roll. -->
  <p>
    Blocked, missed and resisted hits generate just as much threat as hits that
    land.
  </p>
  <!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage; AreaDamageSkill.cs:Apply; Combat.cs:DealDamageAt — eligible targeted and direct area hits add one third of maximum Health, rounded, to positive listed threat before the hit's damage and control threat. -->
  <Formula calculation={threatCalculation} />
  <!-- Source: server-scripts/TargetProjectileSkill.cs:ThrowsShield,Apply — a thrown shield adds the third of maximum Health although it is a projectile. -->
  <p>
    <a href="/skills/shield_of_judgment">Shield of Judgment</a> also adds one third
    of the caster's maximum Hit Points, although it is a projectile.
  </p>
  <!-- Source: server-scripts/Combat.cs:DealDamageAt — negative listed threat reduces existing monster threat to at least 1. -->
  <p>
    A skill with negative listed threat lowers the attacker's threat on the
    monster, to no less than 1.
  </p>
</Chapter>
