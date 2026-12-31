<script lang="ts">
  import SeeAlso from "#lib/components/reference/SeeAlso.svelte";
  import { ATTRIBUTE_RATES } from "#lib/calculation/attribute-rules.ts";
  import { DEFENSE_RATES } from "#lib/calculation/combat.ts";
</script>

<!-- Source: server-scripts/DamageSkill.cs:GetWildStrikeDamageBonus,TryConsumeWildStrike -->
<!-- Source: server-scripts/TargetDamageSkill.cs:ApplyDamage -->
<!-- Source: server-scripts/TargetProjectileSkill.cs:Apply -->
<!-- Source: server-scripts/Combat.cs:DealDamageAt — Magic Resist reduces the converted hit by 0.0005 per point, at most 90%. -->
<div class="space-y-1">
  <h3 class="font-semibold">Wild Strike</h3>
  <p class="text-muted-foreground">
    Your next melee auto attack (Swift Slash) or bow auto attack (Archer Shot)
    consumes the buff, deals {ATTRIBUTE_RATES.wildStrikePerRank} more damage per Wild
    Strike rank and becomes Magic damage. The target's Magic Resist reduces the converted
    damage by
    {DEFENSE_RATES.reductionPerPoint} per point, up to {DEFENSE_RATES.maxReduction}.
  </p>
  <!-- Source: server-scripts/DamageSkill.cs:TryConsumeWildStrike — the buff multiplies the completed auto-attack calculation. -->
  <p class="text-muted-foreground">
    Use the <a class="reference-link" href="/skills/swift_slash#mechanics">
      Swift Slash
    </a>
    or
    <a class="reference-link" href="/skills/archer_shot#mechanics">
      Archer Shot
    </a> calculator for the auto attack's damage before this bonus.
  </p>
  <SeeAlso
    links={[
      { href: "/mechanics/combat#wild-strike", label: "Wild Strike" },
      { href: "/mechanics/combat#damage-pipeline", label: "Damage Steps" },
      { href: "/mechanics/combat#resistance", label: "Defense by Damage Type" },
    ]}
  />
</div>
