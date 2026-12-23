<script lang="ts">
  import { DEFENSE_RATES } from "#lib/calculation/combat.ts";

  let { stat, resists }: { stat: string; resists: string } = $props();
  const rates = DEFENSE_RATES;
</script>

<!-- Source: server-scripts/Combat.cs:GetProbResistMeleeDebuff,GetProbResistMagic,GetProbResistPoison,GetProbResistFire,GetProbResistCold,GetProbResistDisease — Armor Class against physical debuffs or the matching resist adds 0.0005 per point, the level term and the caster's Accuracy adjust it, and the chance stays within 0–0.9. -->
The target's chance to resist {resists} rises by {rates.resistChancePerPoint} per
point of {stat}. Add {rates.levelTermPerLevel} for each level above the caster or
subtract it for each level below, up to {rates.maxLevelTerm} either way. Each 1% of
caster Accuracy lowers the chance by one percentage point. The final chance ranges
from 0% to {rates.maxAvoidance}.
