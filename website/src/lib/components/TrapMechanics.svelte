<script lang="ts">
  import {
    TRAP_TYPE_DESCRIPTIONS,
    TRAP_TYPE_LABELS,
    type TrapDamage,
    type TrapType,
  } from "#lib/constants/traps.ts";
  import { formatNumber } from "#lib/utils/format.ts";

  interface Props {
    type: TrapType;
    fireInterval: number | null;
    damage: TrapDamage;
    compact?: boolean;
  }

  let { type, fireInterval, damage, compact = false }: Props = $props();

  const details = $derived(
    fireInterval != null ? `Fires every ${fireInterval}s.` : "",
  );
</script>

<!-- Source: server-scripts/Trap.cs:OnTriggerEnter2D,OnInteractServer and server-scripts/Player.cs:HasDetectTraps — contact effects and player disarming.
     Source: server-scripts/TrapDetection.cs:Update — active Rogue and Bard mercenaries detect and disarm traps.
     Source: server-scripts/DangerousGround.cs:OnTriggerStay2D — area effect retrigger interval.
     Source: server-scripts/WallTrap.cs:TrapLoop,TryActivateTrap,ActivateTrap — fire interval, overlap area, and direct damage. -->
<span class="text-sm text-muted-foreground">
  {#if type === "disarmable" && compact}
    {TRAP_TYPE_LABELS[type]}
  {:else if type === "wall_trap" && fireInterval != null}
    Fires into its area every {fireInterval}s and can damage you while you are
    inside.
  {:else if damage.damage_per_second !== null}
    <!-- Source: server-scripts/Skills.cs:GetFinalDamageDoT — the matching resist reduces each tick. -->
    Deals {formatNumber(damage.damage_per_second)}
    {damage.damage_type} damage per second while you stand in it, before {damage.damage_type}
    Resist reduces it.
    {#if damage.companion_damage_per_second !== null}
      Mercenaries and companions take {formatNumber(
        damage.companion_damage_per_second,
      )}.
    {/if}
  {:else}
    {TRAP_TYPE_DESCRIPTIONS[type]}
  {/if}
  {#if type === "disarmable" && !compact}
    A Rogue with
    <a href="/skills/detect_traps" class="reference-link"> Detect Traps </a>
    or a Bard with
    <a href="/skills/sharp_senses" class="reference-link"> Sharp Senses </a>
    can disarm it. An active Rogue or Bard mercenary disarms it automatically.
  {/if}
  {#if details && type !== "wall_trap"}
    {details}{/if}
</span>
