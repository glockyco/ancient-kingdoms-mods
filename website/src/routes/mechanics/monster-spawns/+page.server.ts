import { getDb } from "#lib/db.server.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import type { ValueRange } from "#lib/types/respawn.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export interface BossRespawn {
  id: string;
  name: string;
  level: number;
  death_time: number;
  respawn_time: number;
  respawn_probability: number;
  is_summonable: number;
  spawn_time_start: number;
  spawn_time_end: number;
}

export interface SpawnZone {
  id: string;
  name: string;
}

export interface RareSpawn {
  id: string;
  name: string;
  level: ValueRange;
  respawn_time: number;
  respawn_probability: number;
  zones: SpawnZone[];
  is_summonable: number;
}

export interface SpawnWindowMonster {
  id: string;
  name: string;
  level: ValueRange;
  spawn_time_start: number;
  spawn_time_end: number;
  zones: SpawnZone[];
}

export interface SummonTrigger {
  summoned_entity_type: string;
  summoned_entity_id: string;
  summoned_entity_name: string;
  summon_message: string;
  zone_id: string | null;
  zone_name: string | null;
  guards: { id: string; name: string; count: number }[];
  respawn_time: number;
  death_time: number;
  spawn_chance: number;
}

export interface RenewalSage {
  id: string;
  name: string;
  base_fee: number;
  dungeon_name: string;
  dungeon_id: string;
}

export interface RespawnMechanicsPageData {
  /** The corpse time and respawn timer that the most regular monsters share. */
  commonCycle: { death_time: number; respawn_time: number };
  respawnTimers: Record<"regular" | "elite" | "boss", ValueRange>;
  bosses: BossRespawn[];
  rareSpawns: RareSpawn[];
  spawnWindowMonsters: SpawnWindowMonster[];
  summonTriggers: SummonTrigger[];
  renewalSages: RenewalSage[];
  monsterImagePaths: Record<string, string | null>;
  npcImagePaths: Record<string, string | null>;
}

// Source: website/data/compendium.db:monster_creatures — use placed spawn zones, not the bestiary's descriptive area.
/** The zones of the monster's spawns that meet a condition on `zone_spawn`. */
const zonesForMonster = (condition = "1") => `
  (
    SELECT json_group_array(json_object('id', id, 'name', name))
    FROM (
      SELECT DISTINCT z.id, z.name
      FROM monster_creatures zone_spawn
      JOIN zones z ON z.id = zone_spawn.zone_id
      WHERE zone_spawn.monster_id = m.id AND ${condition}
      ORDER BY z.name
    )
  )
`;

// Source: server-scripts/Monster.cs:UpdateServer_DEAD — only a placed monster with respawn set returns after its timer. Training dummies are left out.
/** Each timer of each monster once. Spawns of one monster can have different timers. */
const RESPAWNING_MONSTERS = `
  SELECT DISTINCT m.id, ms.death_time, ms.respawn_time,
    CASE
      WHEN is_boss = 1 OR is_world_boss = 1 THEN 'boss'
      WHEN is_elite = 1 THEN 'elite'
      ELSE 'regular'
    END AS kind
  FROM monsters m JOIN monster_creatures ms ON ms.monster_id = m.id AND ms.source = 'spawn'
  WHERE does_respawn = 1 AND is_dummy = 0
`;

export const load: PageServerLoad = (): RespawnMechanicsPageData => {
  const db = getDb();

  const commonCycle = db
    .prepare(
      `
      SELECT death_time, respawn_time FROM (${RESPAWNING_MONSTERS})
      WHERE kind = 'regular'
      GROUP BY death_time, respawn_time
      ORDER BY COUNT(*) DESC, respawn_time
      LIMIT 1
    `,
    )
    .get() as RespawnMechanicsPageData["commonCycle"];
  const respawnTimers = Object.fromEntries(
    (
      db
        .prepare(
          `
          SELECT kind, MIN(respawn_time) AS min, MAX(respawn_time) AS max
          FROM (${RESPAWNING_MONSTERS}) GROUP BY kind
        `,
        )
        .all() as Array<ValueRange & { kind: string }>
    ).map(({ kind, min, max }) => [kind, { min, max }]),
  ) as RespawnMechanicsPageData["respawnTimers"];

  const bosses = db
    .prepare(
      `
      SELECT DISTINCT m.id, m.name, ms.level, ms.death_time, ms.respawn_time,
        ms.respawn_probability, m.is_summonable, m.spawn_time_start, m.spawn_time_end
      FROM monsters m JOIN monster_creatures ms ON ms.monster_id = m.id AND ms.source = 'spawn'
      WHERE (m.is_boss = 1 OR m.is_world_boss = 1) AND m.does_respawn = 1
      ORDER BY ms.respawn_time DESC, ms.level DESC, m.name
    `,
    )
    .all() as BossRespawn[];

  const rareSpawns = db
    .prepare(
      `
      SELECT m.id, m.name, MIN(ms.level) AS level_min,
        MAX(ms.level) AS level_max, ms.respawn_time, ms.respawn_probability,
        m.is_summonable, ${zonesForMonster(
          "zone_spawn.respawn_time = ms.respawn_time AND zone_spawn.respawn_probability = ms.respawn_probability",
        )} AS zones
      FROM monsters m JOIN monster_creatures ms ON ms.monster_id = m.id AND ms.source = 'spawn'
      WHERE ms.respawn_probability < 1 AND m.does_respawn = 1
      GROUP BY m.id, ms.respawn_time, ms.respawn_probability
      ORDER BY level_min, m.name, ms.respawn_time
    `,
    )
    .all()
    .map((row) => {
      const { level_min, level_max, zones, ...rare } = row as Omit<
        RareSpawn,
        "level" | "zones"
      > & { level_min: number; level_max: number; zones: string };
      return {
        ...rare,
        level: { min: level_min, max: level_max },
        zones: JSON.parse(zones) as SpawnZone[],
      };
    });

  const spawnWindowMonsters = db
    .prepare(
      `
      SELECT m.id, m.name, m.level_min, m.level_max, m.spawn_time_start, m.spawn_time_end,
        ${zonesForMonster()} AS zones
      FROM monsters m
      WHERE m.spawn_time_start != 0 OR m.spawn_time_end != 0
      ORDER BY m.level_max DESC, m.name
    `,
    )
    .all()
    .map((row) => {
      const { level_min, level_max, zones, ...monster } = row as Omit<
        SpawnWindowMonster,
        "level" | "zones"
      > & { level_min: number; level_max: number; zones: string };
      return {
        ...monster,
        level: { min: level_min, max: level_max },
        zones: JSON.parse(zones) as SpawnZone[],
      };
    });

  // The summon trigger references the placed Monster or Npc, and the export reads that object's own values.
  // Source: server-scripts/Npc.cs:deathTime — an NPC's corpse time is a fixed 60 seconds.
  const summonTriggers = db
    .prepare(
      `
      SELECT st.summoned_entity_type, st.summoned_entity_id,
        st.summoned_entity_name, st.summon_message, z.id AS zone_id, z.name AS zone_name,
        (
          SELECT json_group_array(json_object('id', id, 'name', name, 'count', guard_count))
          FROM (
            SELECT mo.id, mo.name, COUNT(*) AS guard_count
            FROM summon_trigger_placeholders sp
            JOIN monster_spawns ms ON ms.id = sp.spawn_id
            JOIN monsters mo ON mo.id = ms.monster_id
            WHERE sp.trigger_id = st.id
            GROUP BY mo.id, mo.name
            ORDER BY mo.name
          )
        ) AS guards,
        st.summoned_is_summonable AS is_summonable,
        st.summoned_respawn_time AS respawn_time,
        COALESCE(st.summoned_death_time, 60) AS death_time,
        st.summoned_respawn_probability AS spawn_chance
      FROM summon_triggers st
      LEFT JOIN zones z ON z.id = st.zone_id
      ORDER BY st.summoned_entity_name
    `,
    )
    .all()
    .map((row) => {
      const { is_summonable, ...trigger } = row as Omit<
        SummonTrigger,
        "guards"
      > & { guards: string; is_summonable: number };
      // Source: server-scripts/SummonMonster.cs:IsSummonDead — a trigger only counts a summonable entity as dead, so it could never summon this one.
      if (!is_summonable)
        throw new Error(
          `Summon trigger for ${trigger.summoned_entity_id} references an entity that is not summonable`,
        );
      return {
        ...trigger,
        guards: JSON.parse(trigger.guards) as SummonTrigger["guards"],
      };
    });

  const renewalSages = db
    .prepare(
      `
      SELECT n.id, n.name, n.gold_required_respawn_dungeon AS base_fee,
        z.id AS dungeon_id, z.name AS dungeon_name
      FROM npcs n
      JOIN zones z ON z.zone_id = n.respawn_dungeon_id
      WHERE n.respawn_dungeon_id > 0
      ORDER BY n.gold_required_respawn_dungeon, z.name
    `,
    )
    .all() as RenewalSage[];

  return {
    bosses,
    commonCycle,
    respawnTimers,
    rareSpawns,
    spawnWindowMonsters,
    summonTriggers,
    renewalSages,
    monsterImagePaths: getEntityImagePaths(db, "monster", [
      ...rareSpawns.map(({ id }) => id),
      ...spawnWindowMonsters.map(({ id }) => id),
      ...summonTriggers
        .filter((trigger) => trigger.summoned_entity_type === "Monster")
        .map((trigger) => trigger.summoned_entity_id),
    ]),
    npcImagePaths: getEntityImagePaths(db, "npc", [
      ...renewalSages.map(({ id }) => id),
      ...summonTriggers
        .filter((trigger) => trigger.summoned_entity_type !== "Monster")
        .map((trigger) => trigger.summoned_entity_id),
    ]),
  };
};
