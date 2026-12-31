import type { Stored } from "#lib/types/stored.ts";
import type Database from "better-sqlite3";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import { loadChambersOverview } from "#lib/queries/chambers.server.ts";
import { error } from "@sveltejs/kit";
import { loadZoneHazards } from "#lib/server/zone-hazards.ts";
import { loadZoneGates } from "./zone-gates.server.ts";
import { loadAncientsTrial } from "./ancients-trial.server.ts";
import {
  TRAP_DAMAGE_COLUMNS,
  TRAP_DAMAGE_JOIN,
} from "#lib/queries/traps.server.ts";
import type {
  ZoneDetailData,
  ZoneMonster,
  ZoneNpc,
  ZoneGatherResource,
  ZoneChest,
  ZoneTrap,
  ZoneAltar,
  ZonePicture,
  ZoneRenewalSage,
} from "#lib/types/zones.ts";
import { normalizeRoles } from "#lib/utils/roles.ts";
import { zoneDescription } from "#lib/server/meta-description.ts";
import { fishingSpotBaseId } from "#lib/utils/fishing-spot.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import { loadAcquisitionItems } from "#lib/acquisition/items.ts";
import { projectProviderMethods } from "#lib/acquisition/projections.ts";
import { chestRewardFields } from "#lib/server/world-acquisition.ts";
import { getZoneEventRegion } from "#lib/queries/regional-events.server.ts";
import type { Season } from "#lib/data/seasonal-events.ts";

const loaded = new Map<string, Promise<ZoneDetailData>>();

/** Everything the views of a zone show. Each view is its own page, so the result is kept. */
export function loadZoneDetail(id: string): Promise<ZoneDetailData> {
  let detail = loaded.get(id);
  if (!detail) {
    detail = readZoneDetail(id);
    loaded.set(id, detail);
  }
  return detail;
}

async function readZoneDetail(id: string): Promise<ZoneDetailData> {
  const db = getDb();

  // Get zone basic info with pre-computed level range
  const zoneRow = db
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
    .get(id) as Stored<ZoneDetailData["zone"]> | undefined;

  if (!zoneRow) {
    throw error(404, `Zone not found: ${id}`);
  }
  const zone = {
    ...zoneRow,
    is_dungeon: Boolean(zoneRow.is_dungeon),
    has_map_bounds: Boolean(zoneRow.has_map_bounds),
  };

  // Count physical spawns and each altar once, with levels from their source facts.
  const monsters = db
    .prepare(
      `
    WITH zone_spawns AS (
      SELECT mc.monster_id, mc.level, mc.health, NULL AS event_health, mc.gold_min, mc.gold_max,
        mc.respawn_time, mc.respawn_probability, ms.position_x, ms.position_y,
        'spawn:' || ms.id AS spawn_key,
        CASE WHEN st.id IS NOT NULL THEN 'summon' END AS special_spawn_type
      FROM monster_creatures mc
      JOIN monster_spawns ms ON ms.id = mc.spawn_id
      LEFT JOIN summon_triggers st ON st.summoned_monster_spawn_id = ms.id
      WHERE mc.zone_id = ?
      UNION ALL
      -- Source: server-scripts/Monster.cs:OnDeath; server-scripts/DefaultEvent.cs:ResetEvent — a monster spawned by another's death has respawn turned off, and an altar removes its monsters when the event ends.
      SELECT event.monster_id, event.level, NULL, event.health, event.gold_min, event.gold_max,
        NULL, NULL, a.position_x, a.position_y, 'altar:' || a.id, 'altar'
      FROM altars a
      JOIN json_each(a.waves) wave
      JOIN json_each(wave.value, '$.monsters') member
      JOIN monster_creatures event ON event.source = 'altar'
        AND event.variant_id = json_extract(member.value, '$.variant_id')
        AND event.level = json_extract(member.value, '$.base_level')
      WHERE a.zone_id = ?
      UNION ALL
      SELECT child.monster_id, child.level, NULL, child.health, child.gold_min, child.gold_max,
        NULL, NULL, parent.position_x, parent.position_y,
        'placeholder:' || parent.id, 'placeholder'
      FROM monster_spawns parent
      JOIN monster_variants origin ON origin.id = parent.variant_id
      JOIN monster_creatures child ON child.source = 'death'
        AND child.variant_id = origin.on_death_variant_id AND child.level = origin.on_death_level
      WHERE parent.zone_id = ?
    )
    SELECT
      m.id,
      m.name,
      m.season,
      va.public_path AS visual_public_path,
      -- An altar raises the Health of its monsters with the number of players, so its base
      -- value is used only if the zone has no other spawn of the monster.
      COALESCE(MIN(ms.health), MIN(ms.event_health)) AS health_min,
      COALESCE(MAX(ms.health), MAX(ms.event_health)) AS health_max,
      m.is_boss,
      m.is_elite,
      m.type_name,
      COALESCE(MIN(CASE WHEN ms.gold_max > 0 THEN ms.gold_min END), 0) AS gold_min,
      MAX(ms.gold_max) AS gold_max,
      CASE WHEN m.does_respawn THEN MIN(ms.respawn_time) END AS respawn_time_min,
      CASE WHEN m.does_respawn THEN MAX(ms.respawn_time) END AS respawn_time_max,
      CASE WHEN m.does_respawn THEN MIN(ms.respawn_probability) END AS respawn_probability_min,
      CASE WHEN m.does_respawn THEN MAX(ms.respawn_probability) END AS respawn_probability_max,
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
      END as special_spawn_type
    FROM monsters m
    LEFT JOIN visual_assets va
      ON va.domain = 'monster'
     AND va.entity_id = m.id
     AND va.kind = 'primary'
    JOIN zone_spawns ms ON ms.monster_id = m.id
    GROUP BY m.id
    ORDER BY level_max DESC, m.name
  `,
    )
    .all(id, id, id)
    .map((row) => {
      const m = row as {
        id: string;
        name: string;
        season: Season | null;
        visual_public_path: string | null;
        health_min: number;
        health_max: number;
        is_boss: boolean;
        is_elite: boolean;
        type_name: string | null;
        gold_min: number | null;
        gold_max: number | null;
        respawn_time_min: number | null;
        respawn_time_max: number | null;
        respawn_probability_min: number | null;
        respawn_probability_max: number | null;
        spawn_time_start: number;
        spawn_time_end: number;
        level_min: number;
        level_max: number;
        spawn_count: number;
        hasMap: number;
        special_spawn_type: string | null;
      };
      return {
        id: m.id,
        name: m.name,
        season: m.season,
        visual_public_path: m.visual_public_path,
        level: m.level_min,
        level_min: m.level_min,
        level_max: m.level_max,
        health_min: m.health_min,
        health_max: m.health_max,
        is_boss: m.is_boss,
        is_elite: m.is_elite,
        type_name: m.type_name,
        gold_min: m.gold_min,
        gold_max: m.gold_max,
        spawn_count: m.spawn_count,
        hasMap: Boolean(m.hasMap),
        respawn_time_min: m.respawn_time_min,
        respawn_time_max: m.respawn_time_max,
        respawn_probability_min: m.respawn_probability_min,
        respawn_probability_max: m.respawn_probability_max,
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
    .all(id) as Array<{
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
  const gatherResources = (
    db
      .prepare(
        `
    SELECT
      gr.id,
      gr.name,
      COUNT(grs.id) as spawn_count,
      MAX(va.public_path) AS visual_public_path,
      gr.is_plant,
      gr.is_mineral,
      gr.is_radiant_spark,
      gr.is_fishing_spot
    FROM gathering_resources gr
    JOIN gathering_resource_spawns grs ON grs.resource_id = gr.id
    LEFT JOIN visual_assets va
      ON va.domain = 'gathering_resource'
     AND va.entity_id = gr.id
     AND va.kind = 'icon'
    WHERE grs.zone_id = ?
    GROUP BY gr.id
    ORDER BY gr.name
  `,
      )
      .all(id) as Stored<ZoneGatherResource>[]
  ).map((row) => ({
    ...row,
    is_plant: Boolean(row.is_plant),
    is_mineral: Boolean(row.is_mineral),
    is_radiant_spark: Boolean(row.is_radiant_spark),
    is_fishing_spot: Boolean(row.is_fishing_spot),
  }));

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
    .all(id) as Array<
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
      t.position_y,
      ${TRAP_DAMAGE_COLUMNS}
    FROM traps t
    LEFT JOIN skills s ON s.id = t.effect_skill_id
    ${TRAP_DAMAGE_JOIN}
    LEFT JOIN zones tz ON tz.id = t.teleport_zone_id
    WHERE t.zone_id = ?
    ORDER BY t.type, t.name
  `,
    )
    .all(id) as ZoneTrap[];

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
    .all(id) as ZoneAltar[];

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
    .get(id) as ZoneRenewalSage | undefined;

  // Count bosses and elites
  const bossCount = monsters.filter((m) => m.is_boss).length;
  const eliteCount = monsters.filter((m) => m.is_elite && !m.is_boss).length;

  const trial = loadAncientsTrial(db, zone.id);
  const trialMonsters = trial?.waves.flatMap((wave) => wave.monsters) ?? [];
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
      trial: trial && {
        waves: trial.waves.length,
        level_min: Math.min(...trialMonsters.map((m) => m.level_min)),
        level_max: Math.max(...trialMonsters.map((m) => m.level_max)),
      },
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
 FROM npc_spawns s JOIN npc_quest_memberships m ON m.npc_spawn_id=s.id AND m.role='offer'
 JOIN quests q ON q.id=m.quest_id WHERE s.zone_id=?
 ORDER BY q.level_recommended,q.veteran_level_recommended,q.name,m.npc_id`,
      )
      .all(id)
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
    trial,
    gates: loadZoneGates(db, zone.id),
    fatecharm: loadFatecharm(db, zone.id),
    stations: loadStations(db, zone.id),
    picture:
      (db
        .prepare(
          `SELECT public_path, width, height FROM visual_assets
            WHERE domain = 'zone' AND kind = 'shot' AND entity_id = ?`,
        )
        .get(zone.id) as ZonePicture | undefined) ?? null,
    renewalSage: renewalSage ?? null,
    eventRegion: getZoneEventRegion(zone.id),
    chambers: loadChambersOverview(db, zone.id),
    market: loadZoneMarket(db, zone.id),
  };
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

function loadFatecharm(
  db: Database.Database,
  zoneId: string,
): ZoneDetailData["fatecharm"] {
  return (
    (db
      .prepare(
        `SELECT i.id, i.name, i.quality, icon.public_path AS image, f.id AS fragment_id,
           f.name AS fragment_name, fragment_icon.public_path AS fragment_image, f.quality AS fragment_quality,
           l.fragment_amount_needed AS fragments
         FROM luck_tokens l
         JOIN items i ON i.id = l.boss_luck_token_id
         JOIN items f ON f.id = l.fragment_token_id
         LEFT JOIN visual_assets icon
           ON icon.domain = 'item' AND icon.entity_id = i.id AND icon.kind = 'icon'
         LEFT JOIN visual_assets fragment_icon
           ON fragment_icon.domain = 'item' AND fragment_icon.entity_id = f.id AND fragment_icon.kind = 'icon'
         WHERE l.zone_id = ?`,
      )
      .get(zoneId) as ZoneDetailData["fatecharm"] | undefined) ?? null
  );
}

function loadStations(
  db: Database.Database,
  zoneId: string,
): ZoneDetailData["stations"] {
  return db
    .prepare(
      `SELECT id, 'crafting_station' AS type, name, sub_zone_name AS area, position_x, position_y
         FROM crafting_stations WHERE zone_id = @id
       UNION ALL
       SELECT id, 'alchemy_table', name, sub_zone_name, position_x, position_y
         FROM alchemy_tables WHERE zone_id = @id
       UNION ALL
       SELECT id, 'scribing_table', name, sub_zone_name, position_x, position_y
         FROM scribing_tables WHERE zone_id = @id
       ORDER BY name, id`,
    )
    .all({ id: zoneId }) as ZoneDetailData["stations"];
}
