import type Database from "better-sqlite3";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import {
  getItemLinkData,
  type ItemLinkData,
} from "#lib/server/entity-image-paths.ts";
import { loadChambersOverview } from "#lib/queries/chambers.server.ts";
import { loadDungeonEscorts } from "#lib/queries/virtues.server.ts";
import { error } from "@sveltejs/kit";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type {
  ZoneDetailData,
  ZoneMonster,
  ZoneNpc,
  ZoneGatherResource,
  ZoneChest,
  ZoneTrap,
  ZoneAltar,
  ZoneConnection,
  ZonePicture,
  ZoneSubZone,
  ZoneRenewalSage,
} from "#lib/types/zones.ts";
import { normalizeRoles } from "#lib/utils/roles.ts";
import { zoneDescription } from "#lib/server/meta-description.ts";
import { fishingSpotBaseId } from "../../../../scripts/gathering-resource-ids.mjs";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import { loadAcquisitionItems } from "#lib/acquisition/items.ts";
import { projectProviderMethods } from "#lib/acquisition/projections.ts";
import { chestRewardFields } from "#lib/server/world-acquisition.ts";
import {
  getProsperityRegion,
  getZoneEventRegion,
} from "#lib/queries/regional-events.server.ts";
import type { Season } from "#lib/data/seasonal-events.ts";

export const prerender = true;

// Generate entries for all zones at build time
export const entries: EntryGenerator = () => {
  const db = getDb();
  const zones = db.prepare("SELECT id FROM zones").all() as Array<{
    id: string;
  }>;

  return zones.map((zone) => ({ id: zone.id }));
};

/** Damage that a zone deals to everyone inside some of its areas. */
export interface ZoneHazard {
  skillId: string;
  skillName: string;
  areas: string[];
  damagePerSecond: number;
  damageType: string;
  resistNeeded: number;
  resistName: string;
}

export const load: PageServerLoad = async ({
  params,
}): Promise<
  ZoneDetailData & {
    itemLinks: Record<string, ItemLinkData>;
    hazards: ZoneHazard[];
  }
> => {
  const db = getDb();

  // Get zone basic info with pre-computed level range
  const zone = db
    .prepare(
      `
    SELECT
      z.id,
      z.name,
      z.is_dungeon,
      z.weather_type,
      z.discovery_exp,
      z.level_min,
      z.level_max,
      z.level_median,
      z.description,
      -- Redaction removes the map geometry of zones whose positions are left
      -- out at the developers' request (redactions.toml [zones.suppress_positions]).
      z.bounds_min_x IS NOT NULL AS has_map_bounds
    FROM zones z
    WHERE z.id = ?
  `,
    )
    .get(params.id) as ZoneDetailData["zone"] | undefined;

  if (!zone) {
    throw error(404, `Zone not found: ${params.id}`);
  }

  // Count physical spawns and each altar once, with levels from their source facts.
  const monsters = db
    .prepare(
      `
    WITH zone_spawns AS (
      SELECT ms.monster_id, ms.level, ms.position_x, ms.position_y,
        'spawn:' || ms.id AS spawn_key,
        CASE WHEN st.id IS NOT NULL THEN 'summon' END AS special_spawn_type
      FROM monster_spawns ms
      LEFT JOIN summon_triggers st ON st.summoned_monster_spawn_id = ms.id
      WHERE ms.zone_id = ?
      UNION ALL
      SELECT k.monster_id, json_extract(member.value, '$.base_level'),
        a.position_x, a.position_y, 'altar:' || a.id, 'altar'
      FROM acquisition_kill_details k
      JOIN altars a ON a.id = k.altar_id
      JOIN json_each(a.waves) wave ON CAST(wave.key AS INTEGER) = k.wave_number
      JOIN json_each(wave.value, '$.monsters') member
        ON CAST(member.key AS INTEGER) = k.wave_member_index
      WHERE a.zone_id = ?
      UNION ALL
      SELECT k.monster_id, target.level,
        parent.position_x, parent.position_y,
        'placeholder:' || parent.id, 'placeholder'
      FROM acquisition_kill_details k
      JOIN monster_spawns parent ON parent.id = k.parent_monster_spawn_id
      JOIN monsters target ON target.id = k.monster_id
      WHERE k.event_kind = 'placeholder' AND parent.zone_id = ?
    )
    SELECT
      m.id,
      m.name,
      m.season,
      va.public_path AS visual_public_path,
      m.level,
      m.health,
      m.health_base,
      m.health_per_level,
      m.is_boss,
      m.is_elite,
      m.type_name,
      m.gold_min,
      m.gold_max,
      m.does_respawn,
      m.death_time,
      m.respawn_time,
      m.respawn_probability,
      m.spawn_time_start,
      m.spawn_time_end,
      MIN(ms.level) as level_min,
      MAX(ms.level) as level_max,
      COUNT(DISTINCT ms.spawn_key) as spawn_count,
      MAX(ms.position_x IS NOT NULL AND ms.position_y IS NOT NULL) AS hasMap,
      CASE
        WHEN MAX(ms.special_spawn_type = 'summon') THEN 'summon'
        WHEN MAX(ms.special_spawn_type = 'altar') THEN 'altar'
        WHEN MAX(ms.special_spawn_type = 'placeholder') THEN 'placeholder'
        ELSE NULL
      END as special_spawn_type,
      MAX(ms.spawn_key LIKE 'spawn:%') AS is_placed
    FROM monsters m
    LEFT JOIN visual_assets va
      ON va.domain = 'monster'
     AND va.entity_id = m.id
     AND va.kind = 'primary'
    JOIN zone_spawns ms ON ms.monster_id = m.id
    GROUP BY m.id
    ORDER BY m.level DESC, m.name
  `,
    )
    .all(params.id, params.id, params.id)
    .map((row) => {
      const m = row as {
        id: string;
        name: string;
        season: Season | null;
        visual_public_path: string | null;
        level: number;
        health: number;
        health_base: number;
        health_per_level: number;
        is_boss: boolean;
        is_elite: boolean;
        type_name: string | null;
        gold_min: number | null;
        gold_max: number | null;
        does_respawn: boolean;
        death_time: number;
        respawn_time: number;
        respawn_probability: number;
        spawn_time_start: number;
        spawn_time_end: number;
        level_min: number | null;
        level_max: number | null;
        spawn_count: number;
        hasMap: number;
        special_spawn_type: string | null;
        is_placed: number;
      };
      // Use spawn level range if available, otherwise canonical level
      const levelMin = m.level_min ?? m.level;
      const levelMax = m.level_max ?? m.level;
      return {
        id: m.id,
        name: m.name,
        season: m.season,
        visual_public_path: m.visual_public_path,
        level: levelMin,
        level_min: levelMin,
        level_max: levelMax,
        health: m.health,
        health_base: m.health_base,
        health_per_level: m.health_per_level,
        is_boss: m.is_boss,
        is_elite: m.is_elite,
        type_name: m.type_name,
        gold_min: m.gold_min,
        gold_max: m.gold_max,
        spawn_count: m.spawn_count,
        hasMap: Boolean(m.hasMap),
        // Source: server-scripts/Monster.cs:OnDeath; server-scripts/DefaultEvent.cs:ResetEvent — a monster spawned by another's death has respawn turned off, and an altar removes its monsters when the event ends.
        no_respawn: !m.does_respawn || !m.is_placed,
        death_time: m.death_time,
        respawn_time: m.respawn_time,
        respawn_probability: m.respawn_probability,
        spawn_time_start: m.spawn_time_start,
        spawn_time_end: m.spawn_time_end,
        special_spawn_type: m.special_spawn_type,
      } as ZoneMonster;
    });

  // Get NPCs in this zone with coordinates
  const npcsRaw = db
    .prepare(
      `
    SELECT
      n.id,
      n.name,
      n.season,
      va.public_path AS visual_public_path,
      n.roles,
      ns.position_x,
      ns.position_y,
      ns.position_z
    FROM npcs n
    LEFT JOIN visual_assets va
      ON va.domain = 'npc'
     AND va.entity_id = n.id
     AND va.kind = 'primary'
    JOIN npc_spawns ns ON ns.npc_id = n.id
    WHERE ns.zone_id = ?
    ORDER BY n.name, (ns.position_x IS NOT NULL AND ns.position_y IS NOT NULL) DESC, ns.id
  `,
    )
    .all(params.id) as Array<{
    id: string;
    name: string;
    season: Season | null;
    visual_public_path: string | null;
    roles: string;
    position_x: number | null;
    position_y: number | null;
    position_z: number | null;
  }>;

  // Deduplicate NPCs by id
  const npcMap = new Map<string, ZoneNpc>();
  for (const npc of npcsRaw) {
    if (!npcMap.has(npc.id)) {
      npcMap.set(npc.id, {
        id: npc.id,
        name: npc.name,
        season: npc.season,
        visual_public_path: npc.visual_public_path,
        roles: normalizeRoles(npc.roles ? JSON.parse(npc.roles) : {}),
        position_x: npc.position_x,
        position_y: npc.position_y,
        position_z: npc.position_z,
      });
    }
  }
  const npcs = Array.from(npcMap.values());

  // Get gathering resources in this zone (with spawn counts)
  const gatherResources = db
    .prepare(
      `
    SELECT
      gr.id,
      gr.name,
      COUNT(grs.id) as spawn_count,
      gr.is_plant,
      gr.is_mineral,
      gr.is_radiant_spark,
      gr.is_fishing_spot
    FROM gathering_resources gr
    JOIN gathering_resource_spawns grs ON grs.resource_id = gr.id
    WHERE grs.zone_id = ?
    GROUP BY gr.id
    ORDER BY gr.name
  `,
    )
    .all(params.id) as ZoneGatherResource[];

  // Get chests in this zone
  const chestRows = db
    .prepare(
      `
    SELECT
      c.id,
      va.public_path AS visual_public_path,
      c.respawn_time,
      c.position_x,
      c.position_y
    FROM chests c
    LEFT JOIN visual_assets va
      ON va.domain = 'chest'
     AND va.entity_id = c.id
     AND va.kind = 'primary'
    WHERE c.zone_id = ?
    ORDER BY c.position_x, c.position_y, c.id
  `,
    )
    .all(params.id) as Array<
    Pick<
      ZoneChest,
      "id" | "visual_public_path" | "respawn_time" | "position_x" | "position_y"
    >
  >;
  const execute = acquisitionQuery(db);
  const chestAcquisition = await loadAcquisition(db, {
    kind: "providers",
    providers: chestRows.map((chest) => ({ kind: "chests", id: chest.id })),
  });
  const acquisitionItems = await loadAcquisitionItems(
    execute,
    chestAcquisition,
  );
  const chests: ZoneChest[] = chestRows.map((chest) => {
    const methods = projectProviderMethods(chestAcquisition, {
      kind: "chests",
      id: chest.id,
    }).filter((method) => method.kind === "world_chest");
    if (methods.length === 0)
      throw new Error(`Missing world chest acquisition ${chest.id}`);
    const randomItems = new Set<string>();
    for (const method of methods) {
      const fixedItems = new Set<string>();
      for (const output of method.outputs) {
        if (
          output.resource_kind !== "item" ||
          output.withheld ||
          !output.item_id
        )
          continue;
        if (output.yield_rule === "pool") randomItems.add(output.item_id);
        else fixedItems.add(output.item_id);
      }
      for (const result of method.probabilityResults) {
        if (
          result.target.kind === "item" &&
          !fixedItems.has(result.target.itemId)
        ) {
          randomItems.add(result.target.itemId);
        }
      }
    }
    return {
      ...chest,
      ...chestRewardFields(methods, acquisitionItems),
      drop_count: randomItems.size,
    };
  });

  // Get traps in this zone
  const traps = db
    .prepare(
      `
    SELECT
      t.id,
      t.name,
      t.type,
      t.effect_skill_id,
      s.name as effect_skill_name,
      t.teleport_zone_id,
      tz.name as teleport_zone_name,
      t.fire_interval,
      t.position_x,
      t.position_y
    FROM traps t
    LEFT JOIN skills s ON s.id = t.effect_skill_id
    LEFT JOIN zones tz ON tz.id = t.teleport_zone_id
    WHERE t.zone_id = ?
    ORDER BY t.type, t.name
  `,
    )
    .all(params.id) as ZoneTrap[];

  // Get altars in this zone
  const altars = db
    .prepare(
      `
    SELECT
      id,
      name,
      type,
      min_level_required,
      required_activation_item_id,
      required_activation_item_name,
      total_waves,
      position_x,
      position_y,
      position_z
    FROM altars
    WHERE zone_id = ?
    ORDER BY name
  `,
    )
    .all(params.id) as ZoneAltar[];

  // Get connected zones (deduplicated, excluding current zone)
  const connectedZones = db
    .prepare(
      `
    SELECT DISTINCT
      z.id,
      z.name,
      z.is_dungeon,
      z.level_min,
      z.level_max
    FROM portals p
    JOIN zones z ON z.id = p.to_zone_id
    WHERE p.from_zone_id = ? AND p.to_zone_id IS NOT NULL AND p.to_zone_id != ?
    ORDER BY z.name
  `,
    )
    .all(params.id, params.id) as ZoneConnection[];

  // Get sub-zones (zone triggers) for this zone
  const subZones = db
    .prepare(
      `
    SELECT
      zt.id,
      zt.name,
      zt.is_outdoor,
      zt.position_x,
      zt.position_y
    FROM zone_triggers zt
    JOIN zones z ON z.zone_id = zt.zone_id
    WHERE z.id = ?
    ORDER BY zt.name
  `,
    )
    .all(params.id) as ZoneSubZone[];

  // Get Renewal Sage NPC that can reset spawns in this zone (for dungeons)
  // The NPC has respawn_dungeon_id matching this zone's zone_id
  // Also get the zone where the Renewal Sage is located
  const renewalSage = db
    .prepare(
      `
    SELECT
      n.id,
      n.name,
      va.public_path AS visual_public_path,
      n.gold_required_respawn_dungeon as gold_cost,
      sage_zone.id as zone_id,
      sage_zone.name as zone_name
    FROM npcs n
    LEFT JOIN visual_assets va
      ON va.domain = 'npc'
     AND va.entity_id = n.id
     AND va.kind = 'primary'
    JOIN zones z ON z.zone_id = n.respawn_dungeon_id
    JOIN npc_spawns ns ON ns.npc_id = n.id
    JOIN zones sage_zone ON sage_zone.id = ns.zone_id
    WHERE z.id = ?
    LIMIT 1
  `,
    )
    .get(params.id) as ZoneRenewalSage | undefined;

  // Count bosses and elites
  const bossCount = monsters.filter((m) => m.is_boss).length;
  const eliteCount = monsters.filter((m) => m.is_elite && !m.is_boss).length;

  const description = zoneDescription(
    {
      name: zone.name,
      is_dungeon: zone.is_dungeon,
      level_min: zone.level_min,
      level_max: zone.level_max,
      median_level: zone.level_median,
      boss_names: monsters
        .filter((monster) => monster.is_boss)
        .map((monster) => monster.name),
    },
    {
      boss_count: bossCount,
      elite_count: eliteCount,
      altar_count: altars.length,
      npc_count: npcs.length,
      chest_count: chests.length,
      gather_count: new Set(
        gatherResources.map((resource) =>
          resource.is_fishing_spot
            ? fishingSpotBaseId(resource.id)
            : resource.id,
        ),
      ).size,
    },
  );

  return {
    zone,
    escort: zone.is_dungeon ? (loadDungeonEscorts(zone.id)[0] ?? null) : null,
    description,
    monsters,
    npcs,
    playerClasses: (
      db.prepare("SELECT name FROM classes ORDER BY name").all() as {
        name: string;
      }[]
    ).map((c) => c.name),
    hazards: loadZoneHazards(db, zone.id),
    offers: db
      .prepare(
        `SELECT DISTINCT q.id,q.name,COALESCE(q.display_type,q.quest_type) AS quest_type,q.level_recommended,q.veteran_level_recommended,m.npc_id,q.level_required,
 EXISTS(SELECT 1 FROM quest_predecessors p WHERE p.quest_id=q.id) AS hasPrevious,
 (SELECT json_group_array(c.name ORDER BY cr.ordinal) FROM quest_class_requirements cr JOIN classes c ON c.id=cr.class_id WHERE cr.quest_id=q.id) AS classes
 FROM npc_spawns s JOIN npc_quest_memberships m ON m.npc_id=s.npc_id AND m.role='offer'
 JOIN quests q ON q.id=m.quest_id WHERE s.zone_id=?
 ORDER BY q.level_recommended,q.veteran_level_recommended,q.name,m.npc_id`,
      )
      .all(params.id)
      .map((raw) => {
        const row = raw as Omit<ZoneDetailData["offers"][number], "classes"> & {
          classes: string;
        };
        return { ...row, classes: JSON.parse(row.classes) as string[] };
      }),
    gatherResources,
    chests,
    traps,
    altars,
    itemLinks: getItemLinkData(db, [
      ...altars.flatMap((altar) =>
        altar.required_activation_item_id && altar.required_activation_item_name
          ? [altar.required_activation_item_id]
          : [],
      ),
      ...chests.flatMap((chest) => [
        ...(chest.key_required_id && chest.key_required_name
          ? [chest.key_required_id]
          : []),
        ...(chest.item_reward_id && chest.item_reward_name
          ? [chest.item_reward_id]
          : []),
      ]),
    ]),
    connectedZones,
    picture:
      (db
        .prepare(
          `SELECT public_path, width, height FROM visual_assets
            WHERE domain = 'zone' AND kind = 'shot' AND entity_id = ?`,
        )
        .get(zone.id) as ZonePicture | undefined) ?? null,
    subZones,
    renewalSage: renewalSage ?? null,
    eventRegion: getZoneEventRegion(zone.id),
    prosperityRegion: getProsperityRegion(zone.id),
    chambers: loadChambersOverview(db, zone.id),
    market: loadZoneMarket(db, zone.id),
  };
};

// Source: server-scripts/ZoneTrigger.cs:ActiveEnviromentHazard — a player or mercenary below the resist threshold gets the hazard's debuff, on entry and every 5 seconds.
function loadZoneHazards(db: Database.Database, zoneId: string): ZoneHazard[] {
  const rows = db
    .prepare(
      `SELECT s.id, s.name, s.damage_over_time_type, s.tooltip_template,
         json_extract(s.healing_per_second_bonus, '$.base_value') AS health_per_second,
         json_group_array(zt.name ORDER BY zt.name) AS areas
       FROM zone_triggers zt
       JOIN zones z ON z.zone_id = zt.zone_id
       JOIN skills s ON s.id = zt.environment_hazard_skill_id
       WHERE z.id = ?
       GROUP BY s.id
       ORDER BY s.name`,
    )
    .all(zoneId) as Array<{
    id: string;
    name: string;
    damage_over_time_type: string;
    tooltip_template: string;
    health_per_second: number;
    areas: string;
  }>;
  return rows.map((row) => {
    // The game keeps the threshold on the area, and the skill's own text states it.
    const threshold = /less than (\d+) (\w+ Resist)/.exec(row.tooltip_template);
    if (!threshold)
      throw new Error(`Zone hazard ${row.id} states no resist threshold`);
    return {
      skillId: row.id,
      skillName: row.name,
      areas: JSON.parse(row.areas) as string[],
      damagePerSecond: -row.health_per_second,
      damageType: row.damage_over_time_type,
      resistNeeded: Number(threshold[1]),
      resistName: threshold[2],
    };
  });
}

function loadZoneMarket(
  db: Database.Database,
  zoneId: string,
): ZoneDetailData["market"] {
  const row = db
    .prepare(
      `SELECT s.id AS stall_id, d.price_percent_min, d.price_percent_max
         FROM market_stalls s JOIN market_definitions d ON d.id = s.market_id
        WHERE s.zone_id = ? AND s.position_x IS NOT NULL
        ORDER BY s.stall_index LIMIT 1`,
    )
    .get(zoneId) as
    | { stall_id: string; price_percent_min: number; price_percent_max: number }
    | undefined;
  return row
    ? {
        stallId: row.stall_id,
        priceMultiplier: {
          min: row.price_percent_min / 100,
          max: row.price_percent_max / 100,
        },
      }
    : null;
}
