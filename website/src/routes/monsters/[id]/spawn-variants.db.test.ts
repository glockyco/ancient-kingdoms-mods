import { describe, expect, it } from "vitest";
import { query } from "#lib/db.server.ts";
import { load } from "./+page.server";
import { load as loadList } from "../+page.server";
import type {
  MonsterDetailData,
  MonstersPageData,
} from "#lib/types/monsters.ts";

const loadMonster = (id: string) =>
  (load as (event: unknown) => Promise<MonsterDetailData>)({ params: { id } });

/** Monsters whose placed creatures have different respawn timers. */
const varied = query<{ id: string; min: number; max: number }>(
  `SELECT m.id, MIN(s.respawn_time) AS min, MAX(s.respawn_time) AS max
   FROM monster_creatures s JOIN monsters m ON m.id = s.monster_id
   WHERE m.does_respawn = 1 AND s.source = 'spawn'
   GROUP BY m.id HAVING MIN(s.respawn_time) < MAX(s.respawn_time)`,
);

describe("spawns with the same name but different values", () => {
  it("lists every respawn timer with the spawns of the zone that have it", async () => {
    expect(varied.map(({ id }) => id)).toContain("mummy");
    for (const { id } of varied) {
      const { spawns } = await loadMonster(id);
      const shown = spawns.regular.flatMap((zone) => {
        expect(
          zone.respawn_times.reduce((sum, time) => sum + time.spawn_count, 0),
        ).toBe(zone.spawn_count);
        return zone.respawn_times.map((time) => ({
          zone_id: zone.zone_id,
          ...time,
        }));
      });
      const placed = query<(typeof shown)[number]>(
        `SELECT s.zone_id, s.respawn_time AS value, COUNT(*) AS spawn_count
         FROM monster_creatures s
         WHERE s.monster_id = ? AND s.source = 'spawn' AND NOT EXISTS (
           SELECT 1 FROM summon_triggers t WHERE t.summoned_monster_spawn_id = s.spawn_id)
         GROUP BY s.zone_id, s.respawn_time`,
        [id],
      );
      expect(shown).toHaveLength(placed.length);
      expect(shown).toEqual(expect.arrayContaining(placed));
    }
  });

  it("gives the range of the timers in the monster list", async () => {
    const { monsters } = (await (loadList as (event: unknown) => unknown)({
      params: {},
    })) as MonstersPageData;
    for (const { id, min, max } of varied)
      expect(monsters.find((monster) => monster.id === id)).toMatchObject({
        respawn_time_min: min,
        respawn_time_max: max,
      });
  });

  it("takes the lowest Health and the highest base XP from the spawns", async () => {
    const placed = query<{ id: string; health: number; xp: number }>(
      `SELECT monster_id AS id, MIN(health) AS health, MAX(base_exp) AS xp
       FROM monster_creatures c
       WHERE source = 'spawn' AND NOT EXISTS (
         SELECT 1 FROM monster_summons s WHERE s.monster_id = c.monster_id AND s.source = 'altar')
       GROUP BY monster_id`,
    );
    const { monsters } = (await (loadList as (event: unknown) => unknown)({
      params: {},
    })) as MonstersPageData;
    for (const { id, health } of placed)
      expect(monsters.find((monster) => monster.id === id)?.health_min).toBe(
        health,
      );
    // Mummies with the same level and Health have different XP multipliers.
    const { monster } = await loadMonster("mummy");
    expect(monster.base_exp_max).toBe(
      placed.find(({ id }) => id === "mummy")!.xp,
    );
    expect(monster.base_exp_min).toBeLessThan(monster.base_exp_max);
  });

  it("says how many Pufflings have each skill that others lack", async () => {
    const { skills, placedCount } = await loadMonster("puffling");
    const some = skills.filter((skill) => skill.spawn_count !== null);
    expect(some.map((skill) => skill.id).sort()).toEqual([
      "azure_flurry",
      "green_puffling_buff",
      "red_puffling_buff",
    ]);
    expect(some.reduce((sum, skill) => sum + skill.spawn_count!, 0)).toBe(
      placedCount,
    );
  });

  it("shows the values of the hostile Hrothar in the world, not of his passive prefab", async () => {
    const { monster, creatures } = await loadMonster("hrothar_stormvein");
    expect(monster.no_aggro_monster).toBe(false);
    expect(creatures).toHaveLength(1);
  });

  it("gives each faction the reputation of the spawns that serve it", async () => {
    const { reputation } = await loadMonster("skeleton");
    const gains = reputation.filter(({ direction }) => direction === "improve");
    expect(gains.length).toBeGreaterThan(1);
  });

  it("lists each drop once per place and chance", async () => {
    const monsters = query<{ id: string }>(
      `SELECT monster_id AS id FROM monster_variants
       GROUP BY monster_id HAVING COUNT(DISTINCT loot_pool_id) > 1`,
    );
    expect(monsters.map(({ id }) => id)).toContain("skeleton");
    for (const { id } of monsters) {
      const { drops } = await loadMonster(id);
      const rows = drops.map((drop) =>
        JSON.stringify([drop.item_id, drop.note, drop.per_kill_chance]),
      );
      expect(new Set(rows).size, id).toBe(rows.length);
    }
  }, 60_000);

  it("names the places of a drop that only some spawns have", async () => {
    const { drops } = await loadMonster("skeleton");
    const notes = (item: string) =>
      drops.filter((drop) => drop.item_id === item).map((drop) => drop.note);
    expect(notes("decayed_bone_remains")).toEqual([null]);
    expect(notes("catacombs_fatecharm_fragment")).toEqual([
      "The Forgotten Catacombs",
    ]);
    expect(notes("agate")).toContain("The Lone-lands (some spawns)");
    expect(notes("agate")).toHaveLength(2);
  });
});
