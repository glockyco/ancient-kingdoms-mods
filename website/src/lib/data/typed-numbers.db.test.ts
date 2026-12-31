import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { DAMAGE_OVER_TIME_SHARES } from "#lib/calculation/attribute-rules.ts";
import { mitigate } from "#lib/calculation/combat.ts";
import { query } from "#lib/db.server.ts";
import { formatNumber } from "#lib/utils/format.ts";

/*
 * Some sentences state a number that the database also holds. Each row names the file, the
 * shortest phrase that holds the number, and the query that supplies it, so an update of the
 * game that changes the number fails here and names the sentence. Numbers that come from the
 * game's code are guarded by their `Source:` comments and `citations.lock.json` instead.
 * A page that already loads the value prints it and needs no row.
 */

interface TypedFact {
  file: string;
  /** Each `$name` stands for the column of that name. Numbers are formatted as on the page. */
  phrase: string;
  /** Returns one row. A fact that no longer holds for every entity returns more rows or none. */
  sql: string;
}

const perRank = (field: string) =>
  `ROUND(json_extract(${field}, '$.bonus_per_level') * 100, 3)`;
const base = (field: string) => `json_extract(${field}, '$.base_value')`;

/** How far monsters chase, most common limit first. */
const CHASE_LIMITS = `WITH limits AS (
  SELECT follow_distance AS yards, COUNT(DISTINCT monster_id) AS monsters
  FROM monster_creatures WHERE follow_distance > 0
  GROUP BY follow_distance ORDER BY monsters DESC
)`;

const PLAYER_SLOTS = `SELECT DISTINCT COUNT(*) AS slots FROM equipment_slots
  WHERE owner_type = 'player' GROUP BY owner_id`;

const MARKET_STOCK = `SELECT DISTINCT
    CASE stock_seconds_min WHEN 180 THEN 'three' END AS low,
    CASE stock_seconds_max WHEN 300 THEN 'five' END AS high
  FROM market_definitions`;

/** The three amounts of discovery XP. The game names the cities in its code. */
const DISCOVERY_XP = `WITH areas AS (
    SELECT t.discovery_exp AS xp, CASE
      WHEN zones.is_dungeon THEN 'dungeon'
      WHEN t.name IN ('Milldenn', 'Bonebreach', 'Thogh Maldur', 'Alaenanore Village', 'Felarii Village') THEN 'city'
      ELSE 'other' END AS kind
    FROM zone_triggers t JOIN zones ON zones.zone_id = t.zone_id
  )
  SELECT DISTINCT city.xp AS city, dungeon.xp AS dungeon, other.xp AS other
  FROM areas city JOIN areas dungeon JOIN areas other
  WHERE city.kind = 'city' AND dungeon.kind = 'dungeon' AND other.kind = 'other'`;

/** How far a skill reaches. */
const range = (skill: string) =>
  `SELECT ${base("cast_range")} AS yards FROM skills WHERE id = '${skill}'`;

const FACTS: TypedFact[] = [
  // Reputation
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "Houses at $required",
    sql: "SELECT DISTINCT faction_required AS required FROM houses",
  },
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "each require $required reputation with their own faction",
    sql: "SELECT DISTINCT faction_required AS required FROM houses",
  },
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "Trial of the Ancients requires $standing with Elven Kingdom",
    sql: `SELECT DISTINCT CAST(standing AS INTEGER) AS standing FROM quest_faction_requirements
          WHERE quest_id = '29_trial_of_the_ancients'`,
  },
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "Recipes, costumes, and pets, at $required ",
    sql: `SELECT DISTINCT faction_required_to_buy AS required FROM items
          WHERE item_type IN ('recipe', 'costume', 'pet') AND faction_required_to_buy > 0`,
  },
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "Mounts, at $required ",
    sql: `SELECT DISTINCT faction_required_to_buy AS required FROM items
          WHERE item_type = 'mount' AND faction_required_to_buy > 0`,
  },
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "AVATAR_OF_WATER = { level: $level, health: $health }",
    sql: `SELECT DISTINCT level, replace(printf('%,d', health), ',', '_') AS health
          FROM monster_creatures WHERE monster_id = 'avatar_of_water'`,
  },
  {
    file: "lib/calculation/reputation.ts",
    phrase: "npcReputation(level = $level,",
    sql: "SELECT level FROM npcs WHERE id = 'king_darin'",
  },
  {
    file: "routes/mechanics/reputation/+page.svelte",
    phrase: "The chance of gold is $percent%",
    sql: `SELECT DISTINCT detail.outer_success * 100 AS percent
          FROM acquisition_world_chest_details detail JOIN chests ON chests.id = detail.chest_id
          WHERE chests.decrease_faction <> ''`,
  },

  // Monsters
  {
    file: "routes/mechanics/monster-spawns/+page.svelte",
    phrase: "Chase limits range from $low to $high yd.",
    sql: `${CHASE_LIMITS} SELECT MIN(yards) AS low, MAX(yards) AS high FROM limits`,
  },
  {
    file: "routes/mechanics/monster-spawns/+page.svelte",
    phrase: "Most monsters use $common yd, and $next yd is also common.",
    sql: `${CHASE_LIMITS} SELECT
            (SELECT yards FROM limits LIMIT 1) AS common,
            (SELECT yards FROM limits LIMIT 1 OFFSET 1) AS next
          WHERE (SELECT MAX(monsters) * 2 > SUM(monsters) FROM limits)`,
  },
  {
    file: "routes/mechanics/monster-spawns/+page.svelte",
    phrase:
      "Halloween monsters spawn only during the Halloween event, and only between $start:00 and $end:00 game time",
    sql: `SELECT DISTINCT spawn_time_start AS start, spawn_time_end AS end
          FROM monsters WHERE season = 'halloween'`,
  },
  {
    file: "lib/data/faq.ts",
    phrase:
      "Between $minutes minutes and $hours hours, depending on the boss. Its page shows the time.",
    sql: `SELECT MIN(creature.respawn_time) / 60 AS minutes, MAX(creature.respawn_time) / 3600 AS hours
          FROM monster_creatures creature JOIN monsters ON monsters.id = creature.monster_id
          WHERE monsters.is_boss = 1 AND monsters.does_respawn = 1`,
  },
  {
    file: "lib/data/faq.ts",
    phrase: "$minutes minutes after the kill for most bosses",
    sql: `WITH corpses AS (
            SELECT creature.death_time / 60 AS minutes, COUNT(DISTINCT monster_id) AS bosses
            FROM monster_creatures creature JOIN monsters ON monsters.id = creature.monster_id
            WHERE monsters.is_boss = 1 AND monsters.does_respawn = 1
            GROUP BY creature.death_time
          )
          SELECT minutes FROM corpses
          WHERE bosses * 2 > (SELECT SUM(bosses) FROM corpses)`,
  },
  {
    file: "lib/data/faq.ts",
    phrase: "behind a portal that needs level $levels",
    sql: `SELECT group_concat(level, ' or ') AS levels FROM (
            SELECT DISTINCT level_required AS level FROM portals
            WHERE level_required > 0 ORDER BY level
          )`,
  },

  // Items
  {
    file: "routes/mechanics/inventory/+page.svelte",
    phrase: "You have $slots equipment slots",
    sql: PLAYER_SLOTS,
  },
  {
    file: "routes/mechanics/inventory/+page.svelte",
    phrase: "saved choices to all $slots equipment slots",
    sql: PLAYER_SLOTS,
  },
  {
    file: "routes/mechanics/inventory/StorageOverview.svelte",
    phrase: "Each character also has $slots equipment slots",
    sql: PLAYER_SLOTS,
  },
  {
    file: "routes/mechanics/inventory/+page.svelte",
    phrase: "Most gear has $points durability points",
    sql: `WITH gear AS (
            SELECT json_extract(stats, '$.max_durability') AS points, COUNT(*) AS items
            FROM items WHERE json_extract(stats, '$.max_durability') > 0
            GROUP BY points
          )
          SELECT points FROM gear WHERE items * 2 > (SELECT SUM(items) FROM gear)`,
  },
  {
    file: "routes/mechanics/inventory/+page.svelte",
    phrase: "The Rusty Pickaxe also has $points",
    sql: `SELECT json_extract(stats, '$.max_durability') AS points FROM items
          WHERE id = 'rusty_pickaxe'`,
  },
  {
    file: "routes/mechanics/world/+page.svelte",
    phrase: "Scroll of Binding requires level $level",
    sql: "SELECT level_required AS level FROM items WHERE id = 'scroll_of_binding'",
  },
  {
    file: "routes/mechanics/death/+page.svelte",
    phrase: "level $level or higher can use a Scroll of Resurrection",
    sql: "SELECT level_required AS level FROM items WHERE id = 'scroll_of_resurrection'",
  },
  {
    file: "routes/mercenaries/+page.svelte",
    phrase: "Scroll of Resurrection requires level $level",
    sql: "SELECT level_required AS level FROM items WHERE id = 'scroll_of_resurrection'",
  },

  {
    file: "routes/items/[id]/+page.svelte",
    phrase: "traders add one offer every $low to $high minutes",
    sql: MARKET_STOCK,
  },
  {
    file: "routes/items/[id]/+page.svelte",
    phrase: "Traders add one offer every $low to $high minutes",
    sql: MARKET_STOCK,
  },

  // Areas
  {
    file: "routes/mechanics/world/+page.svelte",
    phrase:
      "$city XP for a city, $dungeon XP for a dungeon, or $other XP for any other area",
    sql: DISCOVERY_XP,
  },
  {
    file: "routes/mechanics/experience/+page.svelte",
    phrase: "Dungeon $dungeon City (",
    sql: DISCOVERY_XP,
  },
  {
    file: "routes/mechanics/experience/+page.svelte",
    phrase: "$city All other zones $other",
    sql: DISCOVERY_XP,
  },

  // Skills
  {
    file: "routes/mechanics/world/+page.svelte",
    phrase: "$classes can cast Bind Affinity",
    sql: `SELECT group_concat(
            iif(class.key = json_array_length(player_classes) - 1, 'and ', '')
              || upper(substr(class.value, 1, 1)) || substr(class.value, 2) || 's', ', ') AS classes
          FROM skills, json_each(player_classes) class WHERE skills.id = 'bind_affinity'`,
  },
  {
    file: "routes/mechanics/death/+page.svelte",
    phrase: "For $seconds seconds after respawning",
    sql: "SELECT duration_base AS seconds FROM skills WHERE id = 'resurrection_effects'",
  },
  {
    file: "routes/mechanics/combat/chapters/BuffsChapter.svelte",
    phrase: "lengthens your Bard songs by $percent% per rank",
    sql: `SELECT ROUND(bard_song_duration_bonus_per_level * 100, 3) AS percent
          FROM skills WHERE id = 'lingering_melody'`,
  },
  {
    file: "routes/mechanics/combat/chapters/BuffsChapter.svelte",
    phrase: "buffs by $percent% per rank",
    sql: `SELECT ROUND(food_and_drink_buff_duration_bonus_per_level * 100, 3) AS percent
          FROM skills WHERE id = 'tavern_spirit'`,
  },
  {
    file: "routes/mechanics/combat/chapters/BuffsChapter.svelte",
    phrase: "Discordant Verse uses half",
    sql: `SELECT id FROM skills
          WHERE id = 'discordant_verse' AND charisma_power_bonus_multiplier = 0.5`,
  },
  {
    file: "routes/mechanics/combat/chapters/BuffsChapter.svelte",
    phrase:
      "Cacophony deals its listed damage each second plus $percent% of Charisma",
    sql: `SELECT damage_over_time_bonus_per_charisma_point * 100 AS percent
          FROM skills WHERE id = 'cacophony'`,
  },
  {
    file: "routes/mechanics/combat/chapters/BuffsChapter.svelte",
    phrase:
      "every visible player, mercenary, companion and familiar within $yards yd",
    sql: `SELECT DISTINCT ${base("cast_range")} AS yards FROM skills
          WHERE id IN ('cleanse', 'purify', 'purifying_winds', 'nullify_magic')`,
  },
  {
    file: "routes/mechanics/combat/chapters/HealingChapter.svelte",
    phrase: "grows by $percent% of the Hit Points spent per point",
    sql: `SELECT healing_percent_per_intelligence * 100 AS percent
          FROM skills WHERE id = 'death_bloom'`,
  },
  {
    file: "routes/mechanics/combat/chapters/ClassMechanicsChapter.svelte",
    phrase: "so rank $rank deals",
    sql: "SELECT max_level AS rank FROM skills WHERE id = 'wild_strike'",
  },
  {
    file: "routes/mechanics/bard/+page.svelte",
    phrase: "Anthem of Focus grants $percent% more Accuracy than listed",
    sql: `SELECT charisma_power_bonus_multiplier * 100 AS percent
          FROM skills WHERE id = 'anthem_of_focus'`,
  },
  {
    file: "routes/mechanics/bard/+page.svelte",
    phrase:
      "March of Celerity grants $haste% more Haste and $spell% more Spell Haste",
    sql: `SELECT charisma_power_bonus_multiplier * 100 AS haste,
            spell_haste_charisma_multiplier * 100 AS spell
          FROM skills WHERE id = 'march_of_celerity'`,
  },
  {
    file: "routes/mechanics/bard/+page.svelte",
    phrase: "A charmed monster deals $percent% of its usual damage",
    sql: `SELECT ${base("charmed_damage_percent")} * 100 AS percent
          FROM skills WHERE is_bard_charm = 1`,
  },
  {
    file: "routes/mechanics/bard/+page.svelte",
    phrase: "Each point of Charisma adds $percent% to that share",
    sql: `SELECT ${base("charmed_damage_percent")} * charisma_power_bonus_multiplier * 0.1 AS percent
          FROM skills WHERE is_bard_charm = 1`,
  },

  // Classes, mercenaries and summons
  {
    file: "lib/data/classes/guide.ts",
    phrase:
      "Each tick of your damage-over-time spells gains $percent% of your Intelligence",
    sql: `SELECT DISTINCT damage_over_time_bonus_per_intelligence_point * 100 AS percent
          FROM skills WHERE 'necromancer' IN (SELECT value FROM json_each(player_classes))
            AND ${base("healing_per_second_bonus")} < 0`,
  },
  {
    file: "lib/data/classes/guide.ts",
    phrase: "Your undead companion follows your level, up to level $level.",
    sql: "SELECT DISTINCT level_max AS level FROM pets WHERE has_necromancer_pet_stats = 1",
  },
  {
    file: "lib/data/classes/guide.ts",
    phrase: "from $first% of each maximum at rank 1 to $last% at rank $rank.",
    sql: `SELECT ${base("health_cost_percent")} * 100 AS first,
            (${base("health_cost_percent")} + (max_level - 1) * json_extract(health_cost_percent, '$.bonus_per_level')) * 100 AS last,
            max_level AS rank
          FROM skills WHERE id = 'blood_pact' AND health_cost_percent = mana_restored_percent`,
  },
  {
    file: "lib/data/classes/guide.ts",
    phrase:
      "It costs no Mana and helps you and your party within $yards yd until you turn it off or die. After you turn on an aura, wait $seconds seconds",
    sql: `SELECT DISTINCT ${base("cast_range")} AS yards, ${base("cooldown")} AS seconds
          FROM skills WHERE paladin_aura_kind IS NOT NULL AND is_mercenary_skill = 0
            AND ${base("mana_cost")} = 0`,
  },
  {
    file: "lib/components/MercenaryDetail.svelte",
    phrase: "companions within $yards yd of the Paladin. It costs no Mana.",
    sql: `SELECT DISTINCT ${base("cast_range")} AS yards FROM skills
          WHERE paladin_aura_kind IS NOT NULL AND is_mercenary_skill = 1
            AND ${base("mana_cost")} = 0`,
  },
  {
    file: "lib/data/classes/guide.ts",
    phrase:
      "Hallowed Edge deals $edge% more damage and Hammer of Reckoning deals $hammer% more",
    sql: `SELECT edge.paladin_undead_damage_bonus * 100 AS edge,
            hammer.paladin_undead_damage_bonus * 100 AS hammer
          FROM skills edge JOIN skills hammer
          WHERE edge.id = 'hallowed_edge' AND hammer.id = 'hammer_of_reckoning'`,
  },
  {
    file: "lib/data/classes/guide.ts",
    phrase: "all of your learned auras for $seconds seconds",
    sql: "SELECT duration_base AS seconds FROM skills WHERE id = 'last_sanctuary'",
  },
  {
    file: "routes/mechanics/combat/chapters/ClassMechanicsChapter.svelte",
    phrase: "$strong instead of $ordinary Ward per point of Wisdom",
    sql: `SELECT paladin_empowered_ward_per_wisdom AS strong, ward_per_attribute AS ordinary
          FROM skills WHERE id = 'aegis_of_light'`,
  },
  {
    file: "routes/mechanics/combat/chapters/ClassMechanicsChapter.svelte",
    phrase: "Lasts $strong instead of $ordinary seconds",
    sql: `SELECT paladin_party_empowered_duration AS strong, duration_base AS ordinary
          FROM skills WHERE id = 'intercession'`,
  },
  {
    file: "routes/mechanics/combat/chapters/ClassMechanicsChapter.svelte",
    phrase: "Empowers all of its auras for the first $seconds seconds",
    sql: `SELECT paladin_party_empowered_duration AS seconds
          FROM skills WHERE id = 'last_sanctuary'`,
  },
  {
    // Every Ward but Aegis of Light's gains 2 per point, so the guides can name that skill as the exception.
    file: "lib/calculation/attribute-rules.ts",
    phrase: "AEGIS_WARD_SHARE = $share",
    sql: `SELECT DISTINCT ward_per_attribute AS share FROM skills
          WHERE ${base("ward_bonus")} > 0 AND ward_per_attribute <> 2`,
  },
  {
    file: "routes/mercenaries/+page.svelte",
    phrase: "Every class also gains +$points to each resistance every level",
    sql: `SELECT DISTINCT resist.value AS points FROM pets, json_each(json_array(
            magic_resist_per_level, poison_resist_per_level, fire_resist_per_level,
            cold_resist_per_level, disease_resist_per_level)) resist
          WHERE is_mercenary = 1`,
  },
  {
    file: "lib/data/choosing-mercenaries.ts",
    phrase: "from level $level, removes fire and cold effects",
    sql: "SELECT level_required AS level FROM skills WHERE id = 'mercenary_purifying_winds'",
  },
  {
    file: "lib/components/MercenaryDetail.svelte",
    phrase: "At level $level, the Ranger learns Purifying Winds",
    sql: "SELECT level_required AS level FROM skills WHERE id = 'mercenary_purifying_winds'",
  },
  {
    file: "routes/summons/+page.svelte",
    phrase: "+$points Mana Regeneration per rank, up to rank $rank",
    sql: `SELECT json_extract(mana_per_second_bonus, '$.bonus_per_level') AS points,
            max_level AS rank
          FROM skills WHERE id = 'blue_familiar_buff'`,
  },
  {
    file: "routes/summons/+page.svelte",
    phrase: "+$percent% Accuracy per rank, up to rank $rank",
    sql: `SELECT ${perRank("accuracy_bonus")} AS percent, max_level AS rank
          FROM skills WHERE id = 'red_familiar_buff'`,
  },
  {
    file: "routes/summons/+page.svelte",
    phrase: "+$percent% Spell Power per rank, up to rank $rank",
    sql: `SELECT ${perRank("magic_damage_percent_bonus")} AS percent, max_level AS rank
          FROM skills WHERE id = 'arcane_familiar_buff'`,
  },

  // Boss tips
  {
    file: "lib/data/boss-tips.ts",
    phrase: "He summons another every $seconds seconds.",
    sql: `SELECT ${base("cooldown")} AS seconds FROM skills WHERE id = 'fire_surge'`,
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase:
      "Keep everyone but the tank more than $yards yd away. It can kill a Rogue",
    sql: range("molten_tempest"),
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "stay alive and within $yards yd of the altar",
    sql: `SELECT radius_event AS yards FROM altars
          WHERE required_activation_item_id = 'waterstone_of_the_ancients'`,
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "Their aura heals him for $percent% of his Health every second",
    sql: `SELECT ${base("health_percent_per_second_bonus")} * 100 AS percent
          FROM skills WHERE id = 'ember_renewal'`,
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "Step behind a pillar or more than $yards yd away",
    sql: range("searing_mindflame"),
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "back off beyond $yards yd",
    sql: range("ethereal_circle_of_decay"),
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "It reaches $yards yd. Ranged classes",
    sql: range("frostcleave_surge"),
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "within $yards yd right after Frostcleave Surge",
    sql: range("ice_lance"),
  },
  {
    file: "lib/data/boss-tips.ts",
    phrase: "because it reaches $yards yd",
    sql: range("prismatic_annihilation"),
  },
  {
    // Source: server-scripts/Monster.cs:OnDeath — respawnTimeEnd is deathTimeEnd plus respawnTime, so the corpse time counts too.
    file: "lib/data/boss-tips.ts",
    phrase:
      "the Drakelings you cleared come back $minutes minutes $seconds seconds after they die",
    sql: `SELECT DISTINCT CAST(death_time + respawn_time AS INTEGER) / 60 AS minutes,
            CAST(death_time + respawn_time AS INTEGER) % 60 AS seconds
          FROM monster_creatures
          WHERE monster_id = 'drakeling' AND zone_id = 'temple_of_valaark'`,
  },
];

/** The words of a file as a reader sees them, without comments, tags and line breaks. */
function words(file: string): string {
  return readFileSync(`src/${file}`, "utf8")
    .replace(/<!--.*?-->|\/\*.*?\*\//gs, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/<EntityLink[^>]*?\bname="([^"]*)"[^>]*>/g, " $1 ")
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replaceAll(/&#8239;|\\u202F/g, "\u202F")
    .replace(/[ \n\t]+/g, " ")
    .replace(/ ([.,)])/g, "$1");
}

test.each(FACTS)("$file: $phrase", ({ file, phrase, sql }) => {
  const rows = query<Record<string, string | number>>(sql);
  expect(rows, sql).toHaveLength(1);
  const expected = phrase.replace(/\$([a-z]+)/g, (_, name: string) => {
    const value = rows[0][name];
    if (value === undefined) throw new Error(`${phrase} names no ${name}`);
    return typeof value === "number" ? formatNumber(value) : value;
  });
  expect(words(file)).toContain(expected);
});

test("the tip for Avatar of War states what his defenses remove", () => {
  const [war] = query<{ defense: number; resist: number }>(
    `SELECT defense, max(magic_resist, poison_resist, fire_resist, cold_resist, disease_resist) AS resist
     FROM monster_creatures WHERE monster_id = 'avatar_of_war'`,
  );
  const percent = (stat: number) => Math.round(mitigate(1, stat).share * 100);
  expect(words("lib/data/boss-tips.ts")).toContain(
    `His Armor Class removes about ${percent(war.defense)}% of physical damage, but his resistances at most ${percent(war.resist)}% of spell damage.`,
  );
});

describe("damage over time per point of Intelligence", () => {
  const shares = query<{ name: string; percent: number }>(
    `SELECT name, ROUND(damage_over_time_bonus_per_intelligence_point * 100, 3) AS percent
     FROM skills WHERE player_classes != '[]' AND percent > 0
     ORDER BY percent DESC, name`,
  );
  const usual = DAMAGE_OVER_TIME_SHARES.intelligence * 100;

  test("most class skills use the share that the pages print", () => {
    const using = shares.filter(({ percent }) => percent === usual);
    expect(using.length).toBeGreaterThan(shares.length / 2);
  });

  test("the pages name every class skill with another share", () => {
    expect(shares.filter(({ percent }) => percent !== usual)).toEqual([
      { name: "Clinging Darkness", percent: 120 },
      { name: "Funeral Pyre", percent: 120 },
      { name: "Venom of the Grave", percent: 120 },
      { name: "Wasting Plague", percent: 120 },
      { name: "Ensnare", percent: 115 },
    ]);
    const four =
      "Clinging Darkness, Funeral Pyre, Venom of the Grave and Wasting Plague";
    expect(
      words("routes/mechanics/combat/chapters/BuffsChapter.svelte"),
    ).toContain(`${four} add 120%, and Ensnare adds 115%`);
    const character = words("routes/mechanics/character/+page.svelte");
    expect(character).toContain(
      `${four}, which use 120%, and Ensnare, which uses 115%`,
    );
    expect(character).toContain("120 or 115 damage per tick");
  });
});
