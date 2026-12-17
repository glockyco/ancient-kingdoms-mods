<script lang="ts">
  import { getMechanicsContext } from "./context";

  const mechanics = getMechanicsContext();
  const { skill } = $derived(mechanics);
</script>

<!-- Source: server-scripts/BardSongSkill.cs:TryApplyAuraBuff,GetStackingStrength -->
<!-- Source: server-scripts/Buff.cs:ScaleWithCharisma,speedBonus; server-scripts/Skills.cs:AddOrRefreshBuff,TryAddOrRefreshBuff — percentage bonuses scale with the singer's Charisma; non-song buffs also overwrite a matching category, and a Ward replaces a Ward only when it is larger than what is left. -->
<div class="space-y-1">
  <h3 class="font-semibold">Song Category: {skill.buff_category}</h3>
  {#if skill.buff_category === "Ward"}
    <p>
      Another Ward, from a song or not, replaces this song only when it is
      larger than what this song's Ward has left. This song replaces other Wards
      the same way.
    </p>
  {:else}
    <p class="text-muted-foreground">
      A target keeps one song of each category, including songs from other Bards
      and Bard mercenaries. A stronger song replaces a song in the same
      category. At equal strength, the song already active stays.
    </p>
    <p class="text-muted-foreground">
      Strength is the sum of the song's movement speed, Attack Power, Spell
      Power, Haste, Spell Casting Haste and Accuracy bonuses. All except
      movement speed include the singer's Charisma scaling.
    </p>
  {/if}
  <p class="text-muted-foreground">
    See
    <a
      href="/mechanics/bard#songs"
      class="text-blue-600 dark:text-blue-400 hover:underline"
    >
      Bard Songs
    </a>.
  </p>
</div>
