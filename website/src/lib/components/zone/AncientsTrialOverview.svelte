<!-- @component
  How to enter, fight and win the Trial of the Ancients, for the page of its zone.
-->
<script lang="ts">
  import EntityLink from "#lib/components/EntityLink.svelte";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import TopicIcon from "#lib/icons/TopicIcon.svelte";
  import type { AncientsTrial } from "#lib/types/zones.ts";
  import { formatNumber, formatPercent } from "#lib/utils/format.ts";
  import { formatValueRange } from "#lib/utils/respawn.ts";
  import { describeLevels } from "#lib/zones/describe.ts";

  let { trial }: { trial: AncientsTrial } = $props();
</script>

<!-- Source: server-scripts/TalindraNpc.cs:InteractTalindra,Update — she teleports a player whose quest is open, with the party if there is one, and is hidden while a trial is running. -->
<!-- Source: server-scripts/Player.cs:UserCode_CmdTeleportParty__String__Int32__Vector3 — the teleport reaches the party members in proximity. -->
<!-- Source: server-scripts/ZoneInfo.cs:ClearDynamicZones — a completed trial counts as running until no player is in the zone. -->
<PageSection topic="place" title="Getting In" boxed>
  <p>
    Accept the quest
    <a href="/quests/29_trial_of_the_ancients" class="reference-link">
      Trial of the Ancients
    </a>
    and talk to
    <a href="/npcs/talindra_norqirelle" class="reference-link">
      Talindra Norqirelle
    </a>
    in
    <a href="/zones/twilight_forest" class="reference-link">Twilight Forest</a>.
    She takes you there, together with party members near you. She is gone while
    a trial is running, and after a win until everyone has left.
  </p>
</PageSection>

<PageSection topic="event" title="How It Works" boxed>
  <ul class="list-disc space-y-1.5 pl-5">
    <!-- Source: server-scripts/TrialAncientsEvent.cs:OnTriggerEnter2D,StartEvent — a player who enters the area starts the countdown. -->
    <li>
      The first wave comes {trial.start_delay_seconds} seconds after a player enters
      the area.
    </li>
    <!-- Source: server-scripts/TrialAncientsEvent.cs:MainCoroutineEvent — at the end of a wave's time the next wave spawns if no monster is alive, and otherwise the same wave spawns again. The last wave ends the trial as soon as no monster is alive. -->
    <li>
      Every wave takes its full time, even if you kill it sooner. If a monster
      is still alive when the time is up, the same wave comes again on top of
      it.
    </li>
    <li>
      You win as soon as every monster is dead in the last wave. The
      <a href="/npcs/astral_projection" class="reference-link">
        Astral Projection
      </a>
      then appears and completes the quest.
    </li>
    <!-- Source: server-scripts/TrialAncientsEvent.cs:MainCoroutineEvent,ResetEvent — without a living player the event ends and its monsters are removed. -->
    <li>
      If everyone dies, the monsters vanish. The trial starts over when a player
      enters the area again.
    </li>
    <!-- Source: server-scripts/TrialAncientsEvent.cs:SummonMonsters — the monsters get a Health multiplier, no drops and no gold. -->
    <li>
      The monsters have {formatPercent(trial.health_multiplier, {
        decimals: 0,
      })} of their normal Hit Points and drop no items or gold.
    </li>
  </ul>
</PageSection>

<PageSection
  topic="combat"
  title={`Waves (${formatNumber(trial.waves.length)})`}
>
  <div class="grid gap-4 sm:grid-cols-2">
    {#each trial.waves as wave (wave.number)}
      <PageSection level={3} title={`Wave ${wave.number}`} boxed>
        {#snippet aside()}
          <span class="flex items-center gap-1 text-sm text-muted-foreground">
            <TopicIcon topic="time" class="h-4 w-4" />
            {wave.seconds} seconds
          </span>
        {/snippet}
        {#each wave.monsters as monster (monster.id)}
          <div class="flex flex-wrap items-center gap-x-1.5">
            <EntityLink
              href="/monsters/{monster.id}"
              name={monster.name}
              domain="monster"
              entityId={monster.id}
              imageKind="primary"
              imageAvailable={monster.image}
              variant="reference"
              fallback="monster"
              size={28}
            />
            <span class="text-muted-foreground">
              ×{formatNumber(monster.count)}
            </span>
          </div>
          <p class="mt-1 text-sm text-muted-foreground">
            {describeLevels(monster.level_min, monster.level_max)} · {formatValueRange(
              { min: monster.health_min, max: monster.health_max },
              formatNumber,
            )} Hit Points
          </p>
        {/each}
      </PageSection>
    {/each}
  </div>
</PageSection>
