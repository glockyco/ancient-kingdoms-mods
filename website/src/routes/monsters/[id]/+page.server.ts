import type { Stored } from "#lib/types/stored.ts";
import { withLocations } from "#lib/server/list-locations.ts";
import { huntGrounds } from "#lib/queries/hunt-grounds.ts";
import { detailTitle } from "#lib/seo/title.ts";
import { getDb } from "#lib/db.server.ts";
import {
  getItemLinkData,
  type ItemLinkData,
} from "#lib/server/entity-image-paths.ts";
import { error } from "@sveltejs/kit";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type {
  MonsterDetailData,
  MonsterInfo,
  MonsterSkill,
  MonsterSpawnZone,
  MonsterSpawnData,
  SummonSpawnInfo,
  AltarSpawnInfo,
  PlaceholderSpawnInfo,
  MonsterQuest,
  SummonsInfo,
  MonsterCreature,
  OnDeathSpawn,
  SharedSpawnValue,
} from "#lib/types/monsters.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import { monsterDescription } from "#lib/server/meta-description.ts";
import { formatNumber, formatPercent, formatRange } from "#lib/utils/format.ts";
import { getFactionIdsByName } from "#lib/queries/factions.server.ts";
import { getAchievementsLinkingTo } from "#lib/queries/achievements.server.ts";
import { MONSTER_ABILITIES_QUERY } from "#lib/skills/monsterAbilitiesQuery.ts";
import { skillEffectInputs } from "#lib/skills/skillEffects.server.ts";
import { CREATURE_STATS } from "#lib/queries/monster-creatures.ts";
import { monsterKillReputation } from "#lib/utils/killReputation.ts";
import { rangeOf } from "#lib/utils/respawn.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import { evaluateOutputQuantity } from "#lib/acquisition/rules.ts";
import { projectMonsterLoot } from "#lib/acquisition/projections.ts";
import { contextualMonsterDrops } from "#lib/queries/monster-drops.ts";
import { monsterFatecharm } from "#lib/utils/fatecharm.ts";
import {
  formatAltarRequirement,
  type AltarThresholds,
} from "#lib/calculation/altar.ts";
import {
  altarOutcomeSemantics,
  consolidateAltarTiers,
} from "#lib/server/altar-tier-summaries.ts";
import { loadMonsterChambers } from "#lib/queries/chambers.server.ts";
import {
  getMonsterRegionalHunts,
  getMonsterRegionalInvasions,
  type RegionalHuntTarget,
  type RegionalInvasion,
} from "#lib/queries/regional-events.server.ts";
import type { LinkedAchievement } from "#lib/types/achievements.ts";

export const prerender = true;

function countBy(values: readonly string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

export const entries: EntryGenerator = () => {
  const db = getDb();
  const monsters = db.prepare("SELECT id FROM monsters").all() as Array<{
    id: string;
  }>;

  return monsters.map((monster) => ({ id: monster.id }));
};

export const load: PageServerLoad = async ({
  params,
}): Promise<
  MonsterDetailData & {
    hasMap: boolean;
    maxLevel: number;
    title: string;
    regionalInvasions: RegionalInvasion[];
    regionalHunts: RegionalHuntTarget[];
    /** The Chambers zone whose guardian pool holds this monster. */
    chambers: { zoneId: string; zoneName: string } | null;
    achievements: LinkedAchievement[];
    itemLinks: Record<string, ItemLinkData>;
  }
> => {
  const db = getDb();

  const monsterRaw = db
    .prepare(
      `SELECT m.*, r.base_exp_min, r.base_exp_max
       FROM monsters m JOIN monster_ranges r ON r.monster_id = m.id
       WHERE m.id = ?`,
    )
    .get(params.id) as Record<string, unknown> | undefined;

  if (!monsterRaw) {
    throw error(404, `Monster not found: ${params.id}`);
  }

  // Source: server-scripts/Monster.cs:Start,EventEntityTooFarToFollow — a regular monster placed in a dungeon never checks its chase limit; bosses and elites always do.
  const placements = db
    .prepare(
      `SELECT COALESCE(SUM(z.is_dungeon = 1), 0) AS dungeon,
         COALESCE(SUM(z.is_dungeon = 0), 0) AS open,
         COUNT(*) AS total
       FROM monster_spawns ms JOIN zones z ON z.id = ms.zone_id
       WHERE ms.monster_id = ?`,
    )
    .get(params.id) as { dungeon: number; open: number; total: number };
  const chaseLimitScope: MonsterInfo["chase_limit_scope"] =
    monsterRaw.is_boss || monsterRaw.is_elite || placements.dungeon === 0
      ? "everywhere"
      : placements.open === 0
        ? "nowhere"
        : "outside_dungeons";

  const acquisition = await loadAcquisition(db, {
    kind: "monsters",
    monsterIds: [params.id],
  });
  const loot = projectMonsterLoot(acquisition, params.id);
  const locationName = (
    table: "zones" | "altars",
    id: string | null | undefined,
  ) => (id ? (acquisition.entities.get(table)?.get(id)?.name ?? null) : null);
  const lootMethods = loot.contexts.filter(
    (method) => method.ruleId !== "lootless",
  );
  const lootContextLabels = Object.fromEntries(
    lootMethods.map((method) => {
      const zones = [
        ...new Set(
          method.providers.flatMap((provider) => {
            const name = locationName("zones", provider.location?.zoneId);
            return name ? [name] : [];
          }),
        ),
      ];
      const labels =
        method.detail.is_hunt && !method.detail.is_boss
          ? huntGrounds(acquisition, method).map(
              (g) =>
                g.name +
                " · Lv. " +
                (g.low === g.high ? g.low : formatRange(g.low, g.high)),
            )
          : [...zones];
      if (method.ruleId === "altar_final_loot") {
        const altarName =
          typeof method.detail.altar_id === "string"
            ? locationName("altars", method.detail.altar_id)
            : null;
        labels.push(
          altarName ? `${altarName}, Final Wave` : "Final Altar Wave",
        );
      } else if (method.ruleId === "placeholder_loot") {
        labels.push("After the Parent Monster Dies");
      }
      return [method.methodId, labels.join(" · ")];
    }),
  );
  const methodsById = new Map(
    lootMethods.map((method) => [method.methodId, method]),
  );
  const methodsPerLabel = countBy(Object.values(lootContextLabels));
  const lootCommonContext = methodsPerLabel.size === 1;
  const perContextDrops = (
    await contextualMonsterDrops(acquisitionQuery(db), lootMethods, acquisition)
  ).map((drop) => {
    const method = methodsById.get(drop.method_id)!;
    const result = method.probabilityResults.find(
      (result) =>
        result.target.kind === "item" && result.target.itemId === drop.item_id,
    );
    const labels: string[] = [];
    const conditional = method.outputs.find(
      (output) =>
        output.item_id === drop.item_id && output.condition_slot !== null,
    );
    if (conditional && typeof method.detail.altar_id === "string") {
      const tier = (["common", "magic", "epic", "legendary"] as const)[
        conditional.condition_slot!
      ];
      const altar = db
        .prepare(
          "SELECT magic_reward_threshold, epic_reward_threshold, legendary_reward_threshold FROM altars WHERE id = ?",
        )
        .get(method.detail.altar_id) as AltarThresholds;
      const progression = db
        .prepare("SELECT max_level FROM progression_rules WHERE id = 1")
        .get() as { max_level: number };
      labels.push(formatAltarRequirement(tier, altar, progression.max_level));
    }
    return {
      ...drop,
      note: labels.join(" · ") || null,
      chance_event: result?.event ?? "eligible_kill",
    };
  });
  // A drop has one row per chance. The note names where that chance applies,
  // unless it is the same for every spawn that has loot. Altar drops keep one row per reward
  // tier for consolidateAltarTiers.
  const outcomeKey = (drop: (typeof perContextDrops)[number]) =>
    JSON.stringify([
      drop.item_id,
      drop.rate,
      drop.per_kill_chance,
      drop.per_kill_chance_with_fatecharm,
      drop.chance_event,
      drop.note,
    ]);
  const contextsByOutcome = new Map<string, Set<string>>();
  for (const drop of perContextDrops) {
    const key = outcomeKey(drop);
    const contexts = contextsByOutcome.get(key) ?? new Set<string>();
    contexts.add(drop.method_id);
    contextsByOutcome.set(key, contexts);
  }
  const placesNote = (contexts: ReadonlySet<string>) =>
    [...countBy([...contexts].map((id) => lootContextLabels[id]))]
      .map(([label, count]) => {
        const place = lootCommonContext ? "" : label;
        if (count === methodsPerLabel.get(label)) return place;
        return place ? `${place} (some spawns)` : "Some spawns";
      })
      .join(", ");
  const emittedOutcomes = new Set<string>();
  const contextualDrops = perContextDrops.flatMap((drop) => {
    const key = outcomeKey(drop);
    const contexts = contextsByOutcome.get(key)!;
    const everywhere = contexts.size === lootMethods.length;
    if (drop.altar_id && !everywhere) {
      if (lootCommonContext) return [drop];
      const label = lootContextLabels[drop.method_id];
      return [
        { ...drop, note: [label, drop.note].filter(Boolean).join(" · ") },
      ];
    }
    if (emittedOutcomes.has(key)) return [];
    emittedOutcomes.add(key);
    return everywhere ? [drop] : [{ ...drop, note: placesNote(contexts) }];
  });
  const drops = consolidateAltarTiers(
    contextualDrops,
    (drop) => methodsById.get(drop.method_id)!,
    (drop) => {
      const method = methodsById.get(drop.method_id)!;
      return {
        outcome: altarOutcomeSemantics(
          method,
          method.outputs.filter((output) => output.item_id === drop.item_id),
          method.probabilityResults.filter(
            (result) =>
              result.target.kind === "item" &&
              result.target.itemId === drop.item_id,
          ),
        ),
        item: drop.item_id,
        chance: drop.rate,
        fatecharmChance: drop.per_kill_chance_with_fatecharm,
        event: drop.chance_event,
        note: drop.note,
      };
    },
  ).map(({ value }) => value);
  const aggroMessages = (
    db
      .prepare(
        `SELECT DISTINCT message.value AS text
         FROM monster_variants v, json_each(v.aggro_messages) message
         WHERE v.monster_id = ?`,
      )
      .all(params.id) as { text: string }[]
  ).map(({ text }) => text);
  const onDeath = db
    .prepare(
      `SELECT DISTINCT child.id AS monster_id, child.name AS monster_name,
         v.on_death_probability AS probability
       FROM monster_variants v
       JOIN monster_variants cv ON cv.id = v.on_death_variant_id
       JOIN monsters child ON child.id = cv.monster_id
       WHERE v.monster_id = ?
       ORDER BY child.name, probability`,
    )
    .all(params.id) as OnDeathSpawn[];

  const monster: MonsterInfo = {
    id: monsterRaw.id as string,
    name: monsterRaw.name as string,
    level_min: monsterRaw.level_min as number,
    level_max: monsterRaw.level_max as number,
    type_name: monsterRaw.type_name as string | null,
    class_name: monsterRaw.class_name as string | null,
    is_boss: Boolean(monsterRaw.is_boss),
    is_world_boss: Boolean(monsterRaw.is_world_boss),
    is_fabled: Boolean(monsterRaw.is_fabled),
    is_elite: Boolean(monsterRaw.is_elite),
    is_hunt: Boolean(monsterRaw.is_hunt),
    season: monsterRaw.season as Season | null,
    chase_limit_scope: chaseLimitScope,
    gold_min: 0,
    gold_max: 0,
    gold_chance: { min: 0, max: 0 },
    base_exp_min: monsterRaw.base_exp_min as number,
    base_exp_max: monsterRaw.base_exp_max as number,
    does_respawn: Boolean(monsterRaw.does_respawn),
    spawn_time_start: (monsterRaw.spawn_time_start as number) || 0,
    spawn_time_end: (monsterRaw.spawn_time_end as number) || 0,
    on_death: onDeath,
    see_invisibility: Boolean(monsterRaw.see_invisibility),
    is_immune_debuffs: Boolean(monsterRaw.is_immune_debuffs),
    fear_immune: Boolean(monsterRaw.fear_immune),
    flee_on_low_hp: Boolean(monsterRaw.flee_on_low_hp),
    no_aggro_monster: Boolean(monsterRaw.no_aggro_monster),
    has_aura: Boolean(monsterRaw.has_aura),
    // Source: server-scripts/VirtueRules.cs:IsEligibleMonster — dummies and Forgotten Altar event monsters never count.
    // Source: server-scripts/VirtueCombat.cs:MonsterHit — a fair fight starts with the monster's hit, which a passive monster never makes.
    honor_eligible:
      !monsterRaw.is_dummy &&
      !monsterRaw.is_forgotten_altar_event &&
      !monsterRaw.no_aggro_monster,
    aggro_messages: aggroMessages,
    lore_boss: monsterRaw.lore_boss as string | null,
  };
  const goldMethods = loot.contexts.filter((method) =>
    method.outputs.some((output) => output.resource_kind === "gold"),
  );
  if (goldMethods.length)
    monster.gold_chance = rangeOf(
      goldMethods.map((method) => Number(method.detail.gold_probability)),
    );
  const goldQuantities = goldMethods.flatMap((method) =>
    method.outputs
      .filter((output) => output.resource_kind === "gold")
      .flatMap((output) => {
        const quantity = evaluateOutputQuantity(output);
        return quantity.kind === "exact"
          ? [{ min: quantity.value, max: quantity.value }]
          : quantity.kind === "range" && quantity.max !== null
            ? [{ min: quantity.min, max: quantity.max }]
            : [];
      }),
  );
  if (goldQuantities.length) {
    monster.gold_min = Math.min(...goldQuantities.map(({ min }) => min));
    monster.gold_max = Math.max(...goldQuantities.map(({ max }) => max));
  }

  type CreatureRow = Omit<
    MonsterCreature,
    "zone_names" | "spawn_count" | "yell_friends"
  > & {
    yell_friends: number;
    improve_faction: string;
    decrease_faction: string;
  };

  // Get all spawn locations with source info
  const spawnsRaw = db
    .prepare(
      `
    WITH summon_guards AS (
      SELECT st.id, st.summoned_monster_spawn_id, guard.monster_id,
        monster.name AS monster_name, COUNT(*) AS kill_count
      FROM summon_triggers st
      JOIN summon_trigger_placeholders p ON p.trigger_id = st.id
      JOIN monster_spawns guard ON guard.id = p.spawn_id
      JOIN monsters monster ON monster.id = guard.monster_id
      GROUP BY st.id, guard.monster_id
    )
    SELECT mc.*, z.id AS placement_zone_id, z.name AS zone_name, ms.sub_zone_id, zt.name AS sub_zone_name,
      CASE WHEN st.id IS NULL THEN 'regular' ELSE 'summon' END AS spawn_type,
      NULL AS source_monster_id, NULL AS source_monster_name, NULL AS source_spawn_probability,
      NULL AS source_altar_id, NULL AS source_altar_name, NULL AS source_altar_type,
      NULL AS source_altar_wave,
      NULL AS source_altar_activation_item_id, NULL AS source_altar_activation_item_name,
      sg.monster_id AS source_summon_kill_monster_id,
      sg.monster_name AS source_summon_kill_monster_name,
      sg.kill_count AS source_summon_kill_count
    FROM monster_creatures mc
    JOIN monster_spawns ms ON ms.id = mc.spawn_id
    JOIN zones z ON z.id = ms.zone_id
    LEFT JOIN zone_triggers zt ON zt.id = ms.sub_zone_id
    LEFT JOIN summon_triggers st ON st.summoned_monster_spawn_id = ms.id
    LEFT JOIN summon_guards sg ON sg.id = st.id
    WHERE mc.monster_id = ?
    UNION ALL
    SELECT mc.*, z.id, z.name, a.sub_zone_id, zt.name, 'altar',
      NULL, NULL, NULL, a.id, a.name, a.type, k.wave_number,
      a.required_activation_item_id, a.required_activation_item_name,
      NULL, NULL, NULL
    FROM (SELECT DISTINCT altar_id, wave_number, wave_member_index
          FROM acquisition_kill_details WHERE monster_id = ?) k
    JOIN altars a ON a.id = k.altar_id
    JOIN json_each(a.waves) wave ON CAST(wave.key AS INTEGER) = k.wave_number
    JOIN json_each(wave.value, '$.monsters') member ON CAST(member.key AS INTEGER) = k.wave_member_index
    JOIN monster_creatures mc ON mc.source = 'altar'
      AND mc.variant_id = json_extract(member.value, '$.variant_id')
      AND mc.level = json_extract(member.value, '$.base_level')
    JOIN zones z ON z.id = a.zone_id LEFT JOIN zone_triggers zt ON zt.id = a.sub_zone_id
    UNION ALL
    SELECT mc.*, z.id, z.name, parent.sub_zone_id, zt.name, 'placeholder',
      origin.id, origin.name, pv.on_death_probability,
      NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL
    FROM monster_creatures mc
    JOIN monster_variants pv ON pv.on_death_variant_id = mc.variant_id AND pv.on_death_level = mc.level
    JOIN monster_spawns parent ON parent.variant_id = pv.id
    JOIN monsters origin ON origin.id = pv.monster_id
    JOIN zones z ON z.id = parent.zone_id LEFT JOIN zone_triggers zt ON zt.id = parent.sub_zone_id
    WHERE mc.monster_id = ? AND mc.source = 'death'
  `,
    )
    .all(params.id, params.id, params.id)
    .map((row) => {
      const spawn = row as CreatureRow & {
        placement_zone_id: string;
        zone_name: string;
        death_time: number;
        respawn_time: number;
        respawn_probability: number;
        sub_zone_id: string | null;
        sub_zone_name: string | null;
        spawn_type: "regular" | "summon" | "altar" | "placeholder";
        source_monster_id: string | null;
        source_monster_name: string | null;
        source_spawn_probability: number | null;
        source_altar_id: string | null;
        source_altar_name: string | null;
        source_altar_type: string | null;
        source_altar_wave: number | null;
        source_altar_activation_item_id: string | null;
        source_altar_activation_item_name: string | null;
        source_summon_kill_monster_id: string | null;
        source_summon_kill_monster_name: string | null;
        source_summon_kill_count: number | null;
      };
      return {
        ...spawn,
        zone_id: spawn.placement_zone_id,
        // Source: server-scripts/AvatarEvent.cs:SummonMonsters — the Ancient Altar and the Altar of War give each monster they call a chase limit of 90 yd.
        follow_distance:
          spawn.source_altar_type === "avatar" ? 90 : spawn.follow_distance,
      };
    });

  // Group spawns by type
  // Group spawns by type
  const spawns: MonsterSpawnData = {
    regular: [],
    summon: [],
    altar: [],
    trial: null,
    placeholder: null,
  };

  // Aggregate regular spawns by zone, tracking sub-zones and level range
  const regularByZone = new Map<
    string,
    MonsterSpawnZone & { sub_zone_ids: Set<string | null> }
  >();
  // Aggregate summon spawns by zone (all summon spawns in a zone have same kill req)
  const summonByZone = new Map<string, SummonSpawnInfo>();
  // Aggregate altar spawns by altar (collect wave numbers)
  const altarByAltar = new Map<string, AltarSpawnInfo>();
  // Placeholder spawns - take first one (usually only one)
  let placeholderInfo: PlaceholderSpawnInfo | null = null;

  function countValue(values: SharedSpawnValue[], value: number): void {
    const shared = values.find((entry) => entry.value === value);
    if (shared) shared.spawn_count++;
    else values.push({ value, spawn_count: 1 });
  }

  for (const spawn of spawnsRaw) {
    if (spawn.spawn_type === "regular") {
      const { level } = spawn;
      const existing = regularByZone.get(spawn.zone_id);
      if (existing) {
        existing.spawn_count++;
        countValue(existing.respawn_times, spawn.respawn_time);
        countValue(existing.respawn_chances, spawn.respawn_probability);
        existing.level_min = Math.min(existing.level_min, level);
        existing.level_max = Math.max(existing.level_max, level);
        existing.sub_zone_ids.add(spawn.sub_zone_id);
        if (spawn.sub_zone_name) {
          existing.sub_zone_name = spawn.sub_zone_name;
        }
      } else {
        regularByZone.set(spawn.zone_id, {
          zone_id: spawn.zone_id,
          zone_name: spawn.zone_name,
          level_min: level,
          level_max: level,
          spawn_count: 1,
          respawn_times: [{ value: spawn.respawn_time, spawn_count: 1 }],
          respawn_chances: [
            { value: spawn.respawn_probability, spawn_count: 1 },
          ],
          spawn_type: "regular",
          sub_zone_ids: new Set([spawn.sub_zone_id]),
          sub_zone_name: spawn.sub_zone_name,
        });
      }
    } else if (
      spawn.spawn_type === "summon" &&
      spawn.source_summon_kill_monster_id
    ) {
      const summonKey = `${spawn.zone_id}:${spawn.source_summon_kill_monster_id}:${spawn.source_summon_kill_count}`;
      if (!summonByZone.has(summonKey)) {
        summonByZone.set(summonKey, {
          zone_id: spawn.zone_id,
          zone_name: spawn.zone_name,
          sub_zone_id: spawn.sub_zone_id,
          sub_zone_name: spawn.sub_zone_name,
          level: spawn.level,
          respawn_time: spawn.respawn_time,
          respawn_probability: spawn.respawn_probability,
          kill_monster_id: spawn.source_summon_kill_monster_id,
          kill_monster_name: spawn.source_summon_kill_monster_name || "",
          kill_count: spawn.source_summon_kill_count || 0,
        });
      }
    } else if (spawn.spawn_type === "altar" && spawn.source_altar_id) {
      const existing = altarByAltar.get(spawn.source_altar_id);
      if (existing) {
        if (
          spawn.source_altar_wave !== null &&
          !existing.waves.includes(spawn.source_altar_wave)
        ) {
          existing.waves.push(spawn.source_altar_wave);
        }
      } else {
        altarByAltar.set(spawn.source_altar_id, {
          altar_id: spawn.source_altar_id,
          altar_name: spawn.source_altar_name || "",
          zone_id: spawn.zone_id,
          zone_name: spawn.zone_name,
          waves:
            spawn.source_altar_wave !== null ? [spawn.source_altar_wave] : [],
          activation_item_id: spawn.source_altar_activation_item_id,
          activation_item_name: spawn.source_altar_activation_item_name,
        });
      }
    } else if (spawn.spawn_type === "placeholder" && spawn.source_monster_id) {
      if (!placeholderInfo) {
        placeholderInfo = {
          zone_id: spawn.zone_id,
          zone_name: spawn.zone_name,
          source_monster_id: spawn.source_monster_id,
          source_monster_name: spawn.source_monster_name || "",
          spawn_probability: spawn.source_spawn_probability || 1.0,
        };
      }
    }
  }

  // Get zone IDs with regular spawns
  const zoneIdsWithRegularSpawns = Array.from(regularByZone.keys());
  const subZoneCounts = new Map<string, number>();
  if (zoneIdsWithRegularSpawns.length > 0) {
    const placeholders = zoneIdsWithRegularSpawns.map(() => "?").join(",");
    const subZoneCountsRaw = db
      .prepare(
        `SELECT z.id as zone_text_id, COUNT(DISTINCT zt.id) as count
         FROM zones z
         JOIN zone_triggers zt ON zt.zone_id = z.zone_id
         WHERE z.id IN (${placeholders})
         GROUP BY z.id`,
      )
      .all(...zoneIdsWithRegularSpawns) as Array<{
      zone_text_id: string;
      count: number;
    }>;
    for (const row of subZoneCountsRaw) {
      subZoneCounts.set(row.zone_text_id, row.count);
    }
  }

  // Convert maps to arrays, filtering sub_zone_name based on criteria
  // Most spawns first, as the Spawns table sorts, so the description names the main zone first.
  spawns.regular = Array.from(regularByZone.values())
    .sort(
      (a, b) =>
        b.spawn_count - a.spawn_count || a.zone_name.localeCompare(b.zone_name),
    )
    .map((spawn) => {
      const zoneSubZoneCount = subZoneCounts.get(spawn.zone_id) || 0;
      const monsterSubZoneCount = spawn.sub_zone_ids.size;
      // Only show sub-zone if zone has >1 sub-zones AND monster spawns in exactly 1
      const showSubZone =
        zoneSubZoneCount > 1 &&
        monsterSubZoneCount === 1 &&
        !spawn.sub_zone_ids.has(null);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { sub_zone_ids, ...rest } = spawn;
      return {
        ...rest,
        respawn_times: rest.respawn_times.sort((a, b) => a.value - b.value),
        respawn_chances: rest.respawn_chances.sort((a, b) => a.value - b.value),
        sub_zone_name: showSubZone ? spawn.sub_zone_name : null,
      };
    });
  spawns.summon = Array.from(summonByZone.values()).sort((a, b) =>
    a.zone_name.localeCompare(b.zone_name),
  );
  spawns.altar = Array.from(altarByAltar.values()).sort((a, b) =>
    a.altar_name.localeCompare(b.altar_name),
  );
  // Sort wave numbers
  for (const altar of spawns.altar) {
    altar.waves.sort((a, b) => a - b);
  }
  const trialRows = db
    .prepare(
      `SELECT t.zone_id, z.name AS zone_name, member.wave_number, member.level
       FROM ancients_trial_monsters member
       JOIN ancients_trial t ON t.id = member.trial_id
       JOIN zones z ON z.id = t.zone_id
       WHERE member.monster_id = ? ORDER BY member.wave_number`,
    )
    .all(params.id) as {
    zone_id: string;
    zone_name: string;
    wave_number: number;
    level: number;
  }[];
  if (trialRows.length) {
    const levels = rangeOf(trialRows.map((row) => row.level));
    spawns.trial = {
      zone_id: trialRows[0].zone_id,
      zone_name: trialRows[0].zone_name,
      waves: [...new Set(trialRows.map((row) => row.wave_number + 1))],
      level_min: levels.min,
      level_max: levels.max,
    };
  }
  spawns.placeholder = placeholderInfo;
  const altarPlacements = db
    .prepare(
      `
    SELECT CAST(w.key AS INTEGER) = json_array_length(a.waves) - 1 AS is_final
    FROM altars a, json_each(a.waves) w, json_each(w.value, '$.monsters') wm
    WHERE json_extract(wm.value, '$.monster_id') = ?
  `,
    )
    .all(params.id) as Array<{ is_final: number }>;
  const combatSummoners = db
    .prepare(
      `
    SELECT DISTINCT m.id AS monster_id, m.name AS monster_name,
      s.id AS skill_id, s.name AS skill_name,
      s.summon_count_per_cast AS count_per_cast, s.max_active_summons AS max_active
    FROM monster_skills ms
    JOIN monsters m ON m.id = ms.monster_id
    JOIN skills s ON s.id = ms.skill_id
    WHERE s.summoned_monster_id = ? AND s.summon_count_per_cast <> 0
    ORDER BY m.name, s.name
  `,
    )
    .all(params.id) as MonsterDetailData["combatSummoners"];
  const hasOtherLootSpawns =
    spawns.regular.length > 0 ||
    spawns.summon.length > 0 ||
    spawns.placeholder !== null;
  // Source: server-scripts/SummonSkillMonsters.cs:Apply — combat summons also have no loot.
  const onlyLootlessSpawns =
    !hasOtherLootSpawns &&
    (altarPlacements.length > 0 || combatSummoners.length > 0) &&
    altarPlacements.every((p) => !p.is_final);
  if (onlyLootlessSpawns) {
    drops.splice(0, drops.length);
    monster.gold_min = 0;
    monster.gold_max = 0;
    monster.gold_chance = { min: 0, max: 0 };
  }

  // Only skills and bosses spawn a monster that has no rows above.
  const creatureRows: Array<CreatureRow & { zone_name?: string }> =
    spawnsRaw.length > 0
      ? spawnsRaw
      : (db
          .prepare("SELECT * FROM monster_encounters WHERE monster_id = ?")
          .all(params.id) as CreatureRow[]);
  const creaturesByValues = new Map<string, MonsterCreature>();
  for (const row of creatureRows) {
    const values = {
      level: row.level,
      ...(Object.fromEntries(
        CREATURE_STATS.map((stat) => [stat, row[stat]]),
      ) as Record<(typeof CREATURE_STATS)[number], number>),
      accuracy: row.accuracy,
      critical_chance: row.critical_chance,
      block_chance: row.block_chance,
      health_regen_base: row.health_regen_base,
      aggro_range: row.aggro_range,
      follow_distance: row.follow_distance,
      yell_friends: Boolean(row.yell_friends),
    };
    const key = JSON.stringify(values);
    const creature = creaturesByValues.get(key) ?? {
      ...values,
      zone_names: [],
      spawn_count: 0,
    };
    creature.spawn_count++;
    if (row.zone_name && !creature.zone_names.includes(row.zone_name))
      creature.zone_names.push(row.zone_name);
    creaturesByValues.set(key, creature);
  }
  const creatures = [...creaturesByValues.values()];
  for (const { zone_names } of creatures)
    zone_names.sort((a, b) => a.localeCompare(b));
  creatures.sort(
    (a, b) =>
      a.level - b.level ||
      (a.zone_names[0] ?? "").localeCompare(b.zone_names[0] ?? "") ||
      b.spawn_count - a.spawn_count,
  );

  const quests = (
    db
      .prepare(
        `
    SELECT q.id, q.name, q.level_required, q.level_recommended,
      q.veteran_level_recommended,
      q.is_main_quest, q.is_epic_quest, q.is_adventurer_quest, q.is_repeatable,
      'Kill' AS display_type, o.amount, NULL AS item_id, NULL AS item_name, NULL AS quality
    FROM quest_objectives o JOIN quest_objective_monsters target ON target.id = o.id
    JOIN quests q ON q.id = o.quest_id WHERE target.monster_id = ?
    UNION ALL
    SELECT q.id, q.name, q.level_required, q.level_recommended,
      q.veteran_level_recommended,
      q.is_main_quest, q.is_epic_quest, q.is_adventurer_quest, q.is_repeatable,
      q.display_type, o.amount, i.id AS item_id, i.name AS item_name, i.quality
    FROM quest_objectives o JOIN quest_objective_items target ON target.id = o.id
    JOIN items i ON i.id = target.item_id JOIN quests q ON q.id = o.quest_id
    WHERE target.item_id IN (SELECT DISTINCT value FROM json_each(?))
    ORDER BY level_recommended, veteran_level_recommended, name
  `,
      )
      .all(
        params.id,
        JSON.stringify([...new Set(drops.map((drop) => drop.item_id))]),
      ) as Stored<MonsterQuest>[]
  ).map((row) => ({
    ...row,
    is_main_quest: Boolean(row.is_main_quest),
    is_epic_quest: Boolean(row.is_epic_quest),
    is_adventurer_quest: Boolean(row.is_adventurer_quest),
    is_repeatable: Boolean(row.is_repeatable),
  }));

  const questGatedDrop = db
    .prepare(
      `SELECT 1 FROM loot_pool_entries
       WHERE quest_gate = 'public_need'
         AND item_id IN (SELECT value FROM json_each(?)) LIMIT 1`,
    )
    .get(JSON.stringify(drops.map((drop) => drop.item_id)));

  // Get what killing this monster can summon (reverse lookup)
  const summons = db
    .prepare(
      `
    SELECT
      COALESCE(target_monster.id, target_npc.id) AS summoned_monster_id,
      COALESCE(target_monster.name, target_npc.name) AS summoned_monster_name,
      st.summoned_entity_type,
      COUNT(*) AS kill_count,
      z.id AS zone_id, z.name AS zone_name,
      NULL AS sub_zone_id, NULL AS sub_zone_name
    FROM summon_triggers st
    LEFT JOIN monster_spawns target_ms ON target_ms.id = st.summoned_monster_spawn_id
    LEFT JOIN monsters target_monster ON target_monster.id = target_ms.monster_id
    LEFT JOIN npc_spawns target_ns ON target_ns.id = st.summoned_npc_spawn_id
    LEFT JOIN npcs target_npc ON target_npc.id = target_ns.npc_id
    JOIN summon_trigger_placeholders p ON p.trigger_id = st.id
    JOIN monster_spawns guard ON guard.id = p.spawn_id
    JOIN zones z ON z.id = st.zone_id
    WHERE guard.monster_id = ? AND st.summoned_target_withheld = 0
    GROUP BY st.id
  `,
    )
    .all(params.id) as SummonsInfo[];

  // Get monster skills/abilities
  const abilityRows = db
    .prepare(MONSTER_ABILITIES_QUERY)
    .all(params.id) as Omit<MonsterSkill, "effect_input">[];
  const effectInputs = skillEffectInputs(
    abilityRows.map((row) => ({ id: row.id, runtimeLevel: row.runtime_level })),
  );
  const skills: MonsterSkill[] = abilityRows.map((row, index) => ({
    ...row,
    effect_input: effectInputs[index],
  }));

  const visualAsset =
    (db
      .prepare(
        `
      SELECT public_path, width, height, source_field, source_type
      FROM visual_assets
      WHERE domain = 'monster' AND entity_id = ? AND kind = 'primary'
    `,
      )
      .get(params.id) as EntityVisualAsset | undefined) ?? null;

  // Generate meta description
  const regularSpawns = spawnsRaw.filter(
    (spawn) => spawn.spawn_type === "regular",
  );
  // Source: server-scripts/Monster.cs:OnDeath — the respawn deadline follows corpse time plus the respawn timer.
  const returnTimes = regularSpawns.map(
    (spawn) => spawn.death_time + spawn.respawn_time,
  );
  const zoneNames = spawns.regular.map((s) => s.zone_name);
  const altarSpawn =
    spawns.altar.length > 0
      ? {
          altar_name: spawns.altar[0].altar_name,
          zone_name: spawns.altar[0].zone_name,
        }
      : null;
  const summonSpawn = spawns.summon[0] ?? null;
  const metadataDrops = drops.filter((drop) => !drop.altar_id);
  const topMetadataDrop = metadataDrops.find((drop) => !drop.redacted);
  const metadataItemCount = new Set(metadataDrops.map((drop) => drop.item_id))
    .size;

  const description = monsterDescription(
    {
      name: monster.name,
      season: monster.season,
      level_min: monster.level_min,
      level_max: monster.level_max,
      is_boss: monster.is_boss,
      is_elite: monster.is_elite,
      is_fabled: monster.is_fabled,
      is_hunt: monster.is_hunt,
      type_name: monster.type_name,
      health: creatures.every(({ health }) => health === creatures[0].health)
        ? creatures[0].health
        : undefined,
      does_respawn:
        spawns.regular.length > 0 ? monster.does_respawn : undefined,
      return_time:
        regularSpawns.length > 0 &&
        regularSpawns.every((spawn) => spawn.respawn_probability === 1) &&
        monster.spawn_time_start === monster.spawn_time_end
          ? rangeOf(returnTimes)
          : undefined,
      drop_summary: topMetadataDrop
        ? `Drops ${topMetadataDrop.item_name}${topMetadataDrop.per_kill_chance != null ? ` (${formatPercent(topMetadataDrop.per_kill_chance, { decimals: 2 })} per kill)` : ""}${metadataItemCount > 1 ? ` and ${formatNumber(metadataItemCount - 1)} other items` : ""}.`
        : null,
      triggered_origins: [
        ...(spawns.placeholder
          ? [
              {
                monster_name: spawns.placeholder.source_monster_name,
                zone_name: spawns.placeholder.zone_name,
                trigger: "death" as const,
              },
            ]
          : []),
        ...combatSummoners.map((summoner) => ({
          monster_name: summoner.monster_name,
          trigger: "summon" as const,
        })),
      ],
    },
    zoneNames,
    altarSpawn,
    summonSpawn,
  );

  const sameName = db
    .prepare("SELECT 1 FROM monsters WHERE TRIM(name) = ? AND id <> ? LIMIT 1")
    .get(monster.name.trim(), params.id);
  const levels =
    monster.level_min === monster.level_max
      ? "Level " + monster.level_min
      : "Levels " + formatRange(monster.level_min, monster.level_max);
  return {
    hasMap: withLocations(db, "monster", [{ id: monster.id }])[0].hasMap,
    title: detailTitle(monster.name.trim(), {
      family: "Monster",
      source:
        sameName &&
        monster.level_min > 0 &&
        monster.level_max >= monster.level_min
          ? levels
          : null,
    }),
    monster,
    regionalInvasions: getMonsterRegionalInvasions(params.id),
    regionalHunts: getMonsterRegionalHunts(params.id),
    chambers: loadMonsterChambers(db, params.id),
    achievements: getAchievementsLinkingTo(`/monsters/${params.id}`),
    factionIds: getFactionIdsByName(),
    description,
    drops,
    fatecharms: [
      ...new Map(
        loot.contexts.flatMap((method) => {
          const item = monsterFatecharm(acquisition, method);
          return item ? [[item.id, item] as const] : [];
        }),
      ).values(),
    ].sort((a, b) => a.name.localeCompare(b.name)),
    combatSummoners,
    hasLootlessWaves: altarPlacements.some((p) => !p.is_final),
    hasQuestGatedDrops: questGatedDrop !== undefined,
    spawns,
    creatures,
    placedCount: placements.total,
    maxLevel: (
      db
        .prepare("SELECT max_level FROM progression_rules WHERE id = 1")
        .get() as { max_level: number }
    ).max_level,
    reputation: monsterKillReputation({
      is_boss: monster.is_boss,
      is_elite: monster.is_elite,
      creatures: creatureRows.map((row) => ({
        level: row.level,
        health: row.health,
        improve_faction: JSON.parse(row.improve_faction) as string[],
        decrease_faction: JSON.parse(row.decrease_faction) as string[],
      })),
    }),
    quests,
    itemLinks: getItemLinkData(db, [
      ...quests.flatMap((quest) =>
        quest.item_id && quest.display_type !== "Kill" ? [quest.item_id] : [],
      ),
      ...spawns.altar.flatMap((altar) =>
        altar.activation_item_id && altar.activation_item_name
          ? [altar.activation_item_id]
          : [],
      ),
    ]),
    skills,
    summons,
    visualAsset,
  };
};
