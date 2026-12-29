import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { query } from "#lib/db.server.ts";
import { formatNumber } from "#lib/utils/format.ts";

/*
 * Some sentences on the mechanics pages state a number that an exported table also holds.
 * Each test reads the sentence from the page and the number from the table, so an update of
 * the game that changes the number fails here. Numbers that come from the game's code are
 * guarded by their `Source:` comments and `citations.lock.json` instead.
 */

/** The words of a page as a reader sees them, without comments, tags and line breaks. */
function words(page: string): string {
  return readFileSync(`src/routes/mechanics/${page}.svelte`, "utf8")
    .replace(/<!--.*?-->/gs, "")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replaceAll("&#8239;", "\u202F")
    .replace(/[ \n\t]+/g, " ")
    .replace(/ ([.,)])/g, "$1");
}

const column = <T>(sql: string, ...params: unknown[]): T[] =>
  query<{ value: T }>(sql, params).map(({ value }) => value);

/** The one value that all rows share. Fails when they differ, because the text gives one. */
function only<T>(sql: string, ...params: unknown[]): T {
  const values = [...new Set(column<T>(sql, ...params))];
  expect(values, sql).toHaveLength(1);
  return values[0];
}

test("reputation that houses, quests and vendors require", () => {
  const page = words("reputation/+page");
  const source = readFileSync(
    "src/routes/mechanics/reputation/+page.svelte",
    "utf8",
  );
  const houses = formatNumber(
    only<number>("SELECT faction_required AS value FROM houses"),
  );
  expect(page).toContain(`Houses at ${houses}`);
  const trial = only<number>(
    `SELECT CAST(standing AS INTEGER) AS value FROM quest_faction_requirements
     WHERE quest_id = '29_trial_of_the_ancients'`,
  );
  expect(page).toContain(
    `Trial of the Ancients requires ${formatNumber(trial)} with Elven Kingdom`,
  );
  const items = (types: string) =>
    formatNumber(
      only<number>(
        `SELECT faction_required_to_buy AS value FROM items
         WHERE item_type IN (${types}) AND faction_required_to_buy > 0`,
      ),
    ).replaceAll("\u202F", "[ \u202F]");
  expect(source).toMatch(
    new RegExp(
      `Recipes, costumes, and pets, at ${items("'recipe', 'costume', 'pet'")} `,
    ),
  );
  expect(source).toMatch(new RegExp(`Mounts, at ${items("'mount'")} `));
});

test("the monster of the reputation example", () => {
  const [avatar] = query<{ level: number; health: number }>(
    `SELECT DISTINCT level, health FROM monster_creatures
     WHERE monster_id = 'avatar_of_water'`,
  );
  const page = words("reputation/+page");
  expect(page).toContain(
    `level ${avatar.level} boss with ${formatNumber(avatar.health)} maximum Hit Points`,
  );
  expect(
    readFileSync("src/routes/mechanics/reputation/+page.svelte", "utf8"),
  ).toContain(
    `reputationExample(${avatar.level}, ${avatar.health.toLocaleString("en-US").replaceAll(",", "_")})`,
  );
});

test("how far monsters chase", () => {
  const limits = query<{ yards: number; monsters: number }>(
    `SELECT follow_distance AS yards, COUNT(DISTINCT monster_id) AS monsters
     FROM monster_creatures WHERE follow_distance > 0
     GROUP BY follow_distance ORDER BY monsters DESC`,
  );
  const yards = limits.map((limit) => limit.yards);
  expect(words("monster-spawns/+page")).toContain(
    `Chase limits range from ${Math.min(...yards)} to ${Math.max(...yards)} yd. Most monsters use ${yards[0]} yd, and ${yards[1]} yd is also common.`,
  );
  const total = limits.reduce((sum, limit) => sum + limit.monsters, 0);
  expect(limits[0].monsters).toBeGreaterThan(total / 2);
});

test("skills whose strength the combat page names", () => {
  const page = words("combat/chapters/BuffsChapter");
  const share = (name: string, field: string) =>
    Math.round(
      only<number>(
        `SELECT ${field} AS value FROM skills WHERE name = ?`,
        name,
      ) * 100,
    );
  expect(page).toContain(
    `lengthens your Bard songs by ${share("Lingering Melody", "bard_song_duration_bonus_per_level")}% per rank`,
  );
  expect(page).toContain(
    `buffs by ${share("Tavern Spirit", "food_and_drink_buff_duration_bonus_per_level")}% per rank`,
  );
  const exceptions = query<{ name: string; percent: number }>(
    `SELECT name, CAST(ROUND(damage_over_time_bonus_per_intelligence_point * 100) AS INTEGER) AS percent
     FROM skills WHERE player_classes != '[]'
       AND damage_over_time_bonus_per_intelligence_point NOT IN (0, 1.25)
     ORDER BY percent DESC, name`,
  );
  expect(exceptions).toEqual([
    { name: "Clinging Darkness", percent: 120 },
    { name: "Funeral Pyre", percent: 120 },
    { name: "Venom of the Grave", percent: 120 },
    { name: "Wasting Plague", percent: 120 },
    { name: "Ensnare", percent: 115 },
  ]);
  expect(page).toContain(
    "Clinging Darkness, Funeral Pyre, Venom of the Grave and Wasting Plague add 120%, and Ensnare adds 115%",
  );
});

test("durability of gear", () => {
  const [common] = column<number>(
    `SELECT json_extract(stats, '$.max_durability') AS value FROM items
     WHERE json_extract(stats, '$.max_durability') > 0
     GROUP BY value ORDER BY COUNT(*) DESC`,
  );
  const rusty = only<number>(
    `SELECT json_extract(stats, '$.max_durability') AS value FROM items
     WHERE id = 'rusty_pickaxe'`,
  );
  expect(words("inventory/+page")).toContain(
    `Most gear has ${common} durability points. The Rusty Pickaxe also has ${rusty}`,
  );
});

test("protection after a respawn and the resurrection scroll", () => {
  const page = words("death/+page");
  expect(page).toContain(
    `For ${only<number>("SELECT duration_base AS value FROM skills WHERE id = 'resurrection_effects'")} seconds after respawning`,
  );
  expect(page).toContain(
    `level ${only<number>("SELECT level_required AS value FROM items WHERE id = 'scroll_of_resurrection'")} or higher can use a Scroll of Resurrection`,
  );
});
