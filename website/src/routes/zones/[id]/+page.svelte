<script lang="ts">
  import Flame from "@lucide/svelte/icons/flame";
  import Megaphone from "@lucide/svelte/icons/megaphone";
  import Shield from "@lucide/svelte/icons/shield";
  import Store from "@lucide/svelte/icons/store";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import PageSection from "#lib/components/page/PageSection.svelte";
  import Seo from "#lib/components/Seo.svelte";
  import ChambersZoneOverview from "#lib/components/chambers/ChambersZoneOverview.svelte";
  import BossCard from "#lib/components/zone/BossCard.svelte";
  import ZoneSection from "#lib/components/zone/ZoneSection.svelte";
  import ZoneTile from "#lib/components/zone/ZoneTile.svelte";
  import { MARKET_PAGE } from "#lib/data/milldenn-market.ts";
  import { detailTitle } from "#lib/seo/title.ts";
  import type { ZoneGate, ZoneTrap } from "#lib/types/zones.ts";
  import { formatNumber } from "#lib/utils/format.ts";
  import {
    describeGate,
    describeLevels,
    describeReturn,
    describeTrap,
  } from "#lib/zones/describe.ts";

  let { data } = $props();

  const mapped = $derived(data.zone.has_map_bounds);
  // Traps with the same effect behave the same, so each effect is one entry.
  const traps = $derived([
    ...new Map(
      data.traps.map((trap: ZoneTrap) => [
        [trap.type, trap.effect_skill_id, trap.teleport_zone_id].join("|"),
        trap,
      ]),
    ).values(),
  ]);
  // The way in shows its zone already, so only the other neighbours follow.
  const exits = $derived(
    data.gates.exits.filter(
      (exit) =>
        !data.zone.is_dungeon ||
        !data.gates.entrances.some((gate) => gate.from_id === exit.id),
    ),
  );
  const doorNote = (gate: ZoneGate) =>
    gate.to_area && gate.to_area !== gate.from_area
      ? `To ${gate.to_area.replace(`${data.zone.name}: `, "")}`
      : "Opens a way inside";
</script>

{#snippet gateTile(gate: ZoneGate, note: string)}
  <ZoneTile
    item={gate.key_id && gate.key_quality !== null
      ? { id: gate.key_id, quality: gate.key_quality }
      : null}
    href={gate.guard_id
      ? `/monsters/${gate.guard_id}`
      : `/zones/${gate.from_id}`}
    name={gate.key_name ??
      (gate.guard_name ? `Kill ${gate.guard_name}` : gate.from_name)}
    image={gate.key_image ?? gate.guard_image ?? gate.from_image}
    note={describeGate(gate, note)}
    map={mapped && gate.has_map
      ? { type: "portal", id: gate.id, name: "this entrance" }
      : null}
  />
{/snippet}

<Seo
  title={detailTitle(data.zone.name, { family: "Zone" })}
  description={data.description}
  path={`/zones/${data.zone.id}`}
/>

{#if data.chambers}
  <ChambersZoneOverview overview={data.chambers} />
{:else if !mapped}
  <p class="text-sm text-muted-foreground">
    At the developers' request, nothing in {data.zone.name} is shown on the map.
  </p>
{/if}

{#each data.hazards as hazard (hazard.skillId)}
  <!-- Source: server-scripts/ZoneTrigger.cs:ActiveEnviromentHazard — each player and mercenary is checked against their own resist, on entry and every 5 seconds. -->
  <!-- Source: server-scripts/Skills.cs:GetFinalDamageDoT — the matching resist reduces each tick. -->
  <p
    class="flex max-w-3xl gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3.5 leading-relaxed"
  >
    <Shield class="mt-1 size-5 shrink-0" aria-hidden="true" />
    <span>
      <strong>
        You need {formatNumber(hazard.resistNeeded)}
        {hazard.resistName} here.
      </strong>
      Below that,
      <a href="/skills/{hazard.skillId}" class="reference-link">
        {hazard.skillName}
      </a>
      deals {formatNumber(hazard.damagePerSecond)}
      {hazard.damageType} damage every second, before {hazard.resistName} reduces
      it. Each mercenary needs the resist too.
    </span>
  </p>
{/each}

{#if data.zone.is_dungeon && data.gates.entrances.length}
  <ZoneSection topic="place" title="Getting In">
    {#each data.gates.entrances as gate (gate.id)}
      {@render gateTile(
        gate,
        gate.key_id || gate.guard_id
          ? `From ${gate.from_name}`
          : "Open entrance",
      )}
    {/each}
  </ZoneSection>
{/if}

{#if data.bosses.length}
  <PageSection topic="monster" title="Bosses">
    <ul class="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4">
      {#each data.bosses as boss (boss.id)}
        <BossCard {boss} mapped={mapped && boss.hasMap} />
      {/each}
    </ul>
  </PageSection>
{/if}

{#if data.elites.length}
  <ZoneSection topic="monster" title="Elites">
    {#each data.elites as elite (elite.id)}
      <ZoneTile
        href="/monsters/{elite.id}"
        name={elite.name}
        image={elite.visual_public_path}
        note={describeReturn(elite)}
        map={mapped && elite.hasMap ? { type: "monster", id: elite.id } : null}
      />
    {/each}
  </ZoneSection>
{/if}

{#if traps.length}
  <!-- Source: server-scripts/Player.cs:HasDetectTraps; server-scripts/TrapDetection.cs:Update — Rogues and Bards, players or mercenaries, disarm traps. -->
  <ZoneSection topic="trap" title="Traps">
    {#each traps as trap (trap.id)}
      <ZoneTile
        href={trap.effect_skill_id ? `/skills/${trap.effect_skill_id}` : null}
        name={trap.effect_skill_name ?? "Teleport Trap"}
        icon={TriangleAlert}
        note={describeTrap(trap.type, trap.fire_interval)}
      />
    {/each}
  </ZoneSection>
{/if}

{#if data.gates.doors.length}
  <ZoneSection topic="requirement" title="Locked Doors Inside">
    {#each data.gates.doors as gate (gate.id)}
      {@render gateTile(gate, doorNote(gate))}
    {/each}
  </ZoneSection>
{/if}

{#if data.altars.length || data.hasRegionalEvents || data.market}
  <ZoneSection topic="event" title="Events">
    {#each data.altars as altar (altar.id)}
      <ZoneTile
        href="/altars/{altar.id}"
        name={altar.name}
        icon={Flame}
        note={[
          altar.min_level_required > 1
            ? `From level ${altar.min_level_required}`
            : null,
          altar.required_activation_item_name
            ? `needs ${altar.required_activation_item_name}`
            : null,
        ]
          .filter(Boolean)
          .join(", ")}
        map={mapped && altar.position_x !== null
          ? { type: "altar", id: altar.id }
          : null}
      />
    {/each}
    {#if data.hasRegionalEvents}
      <ZoneTile
        href="/mechanics/regional-events"
        name="Regional Events"
        icon={Megaphone}
        note="Requests, hunts and invasions"
      />
    {/if}
    {#if data.market}
      <ZoneTile
        href={MARKET_PAGE}
        name="Milldenn Market"
        icon={Store}
        note="Traders with changing stock"
        map={{ type: "market_stall", id: data.market.stallId }}
      />
    {/if}
  </ZoneSection>
{/if}

{#if exits.length || data.renewalSage}
  <ZoneSection
    topic="place"
    title={data.zone.is_dungeon ? "Nearby" : "Leads To"}
  >
    {#each exits as exit (exit.id)}
      <ZoneTile
        href="/zones/{exit.id}"
        name={exit.name}
        image={exit.image}
        note={exit.keys.length
          ? `Needs ${exit.keys.join(" or ")}`
          : describeLevels(exit.level_min, exit.level_max)}
      />
    {/each}
    {#if data.renewalSage}
      <!-- Source: server-scripts/Npc.cs:1769-1775; server-scripts/Player.cs:17026-17053 — renewal uses gold when priced and resets respawn timers for monsters that can return. -->
      <ZoneTile
        href="/npcs/{data.renewalSage.id}"
        name={data.renewalSage.name}
        image={data.renewalSage.visual_public_path}
        note={`Resets this dungeon's respawn timers${data.renewalSage.gold_cost > 0 ? ` for ${formatNumber(data.renewalSage.gold_cost)} gold` : ""}`}
        map={{ type: "npc", id: data.renewalSage.id }}
      />
    {/if}
  </ZoneSection>
{/if}

{#if data.lore}
  <PageSection topic="lore" title="Lore">
    <p
      class="max-w-prose leading-relaxed whitespace-pre-wrap text-muted-foreground"
    >
      {data.lore}
    </p>
  </PageSection>
{/if}
