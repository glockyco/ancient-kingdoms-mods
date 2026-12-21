import Database from "better-sqlite3";
import { expect, test, vi } from "vitest";
import * as connection from "#lib/db.server.ts";
import type { AltarDetailPageData } from "#lib/types/altars.ts";
import { load as overview } from "./+page.server";
import { entries, load as detail } from "./[id]/+page.server";

const war = "altar_altar_of_war_winterforge_221_1072";
const forgotten = "altar_forgotten_altar_crescent_coast_340_480";
const list = () => overview({ params: {} });
async function page(id: string) {
  return (await detail({ params: { id } } as Parameters<
    typeof detail
  >[0])) as AltarDetailPageData;
}

test("all altar entries retain overview order, final bosses and reward descriptions", async () => {
  const data = await list();
  const routes = await entries();
  expect(routes.map((row) => row.id).sort()).toEqual(
    data.altars.map((row) => row.id).sort(),
  );
  expect(data.crawlable).toEqual({
    basePath: "/altars",
    page: 1,
    pageSize: 20,
    total: 7,
  });
  const rows = [];
  for (const row of data.altars) {
    const { altar, bosses, rewards, waves, achievements, description } =
      await page(row.id);
    expect(waves).toHaveLength(row.totalWaves);
    expect(waves.reduce((n, w) => n + w.monsters.length, 0)).toEqual(
      row.totalEnemies,
    );
    expect(bosses.map((b) => b.monsterId)).toEqual(row.bossIds);
    expect(bosses.map((b) => b.monsterName)).toEqual(row.bossNames);
    expect(altar.zoneId).toBe(row.zoneId);
    expect(row.hasMap).toBe(true);
    expect(achievements.length > 0).toBe(row.type === "forgotten");
    expect(rewards.map((r) => r.tier)).toEqual(
      row.type === "avatar" ? [] : ["common", "magic", "epic", "legendary"],
    );
    for (const boss of bosses) {
      const ids = boss.drops.map((d) => d.itemId);
      expect(new Set(ids).size).toBe(ids.length);
      for (const reward of rewards) expect(ids).not.toContain(reward.itemId);
    }
    rows.push({
      id: row.id,
      bosses: row.bossIds,
      enemies: row.totalEnemies,
      subzone: altar.subZoneName,
      description,
      rewards: rewards.map((r) => [r.itemId, r.dropRate]),
    });
  }
  expect(rows).toMatchSnapshot();
});
test("unknown altar IDs return 404", async () => {
  await expect(page("missing-altar")).rejects.toMatchObject({ status: 404 });
});

test("final wave multiplicity, fabled filtering and empty waves remain explicit", async () => {
  // Only mutate an isolated in-memory copy, including during failures.
  const db = new Database(connection.getDb().serialize());
  const get = vi.spyOn(connection, "getDb").mockReturnValue(db);
  try {
    const { waves } = await page(war);
    const last = waves.at(-1)!;
    const boss = last.monsters.find((m) => m.is_boss)!;
    const update = db.prepare("UPDATE altars SET waves=? WHERE id=?");
    const set = () => update.run(JSON.stringify(waves), war);
    const summary = async () =>
      (await list()).altars.find((row) => row.id === war)!;
    const other = (await page(forgotten)).waves.at(-1)!.monsters[0];
    last.monsters = [
      boss,
      { ...boss, base_level: boss.base_level + 1 },
      { ...other, is_elite: false, is_boss: false, is_fabled: true },
    ];
    set();
    expect((await summary()).bossIds).toEqual([
      boss.monster_id,
      boss.monster_id,
    ]);
    const changed = await page(war);
    expect(changed.bosses.map((b) => b.monsterId)).toEqual([
      boss.monster_id,
      other.monster_id,
    ]);
    expect(changed.bosses[0].level).toBe(boss.base_level);
    update.run("[]", war);
    expect(await summary()).toMatchObject({ totalEnemies: 0, bossIds: [] });
    expect(await page(war)).toMatchObject({
      waves: [],
      bosses: [],
      rewards: [],
    });
  } finally {
    get.mockRestore();
    db.close();
  }
});
