import type { Stored } from "#lib/types/stored.ts";
import { vendorStanding } from "#lib/utils/vendor-standing.ts";
import { getDb } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type {
  NpcDetailPageData,
  NpcInfo,
  NpcMessages,
  NpcRoles,
  NpcQuestOffered,
  NpcItemSold,
  NpcSpawnLocation,
  NpcRollRules,
} from "#lib/types/npcs.ts";
import { npcDescription } from "#lib/server/meta-description.ts";
import { npcKillReputation } from "#lib/utils/killReputation.ts";
import { distinctSubzoneName, formatNumber } from "#lib/utils/format.ts";
import { getFactionIdsByName } from "#lib/queries/factions.server.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import { loadAcquisition } from "#lib/server/acquisition.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import { SEASON_ORDER } from "#lib/data/seasonal-events.ts";
import {
  projectMethodSeasons,
  projectQuestSeasons,
} from "#lib/acquisition/projections.ts";

export const prerender = true;

export const entries: EntryGenerator = () => {
  const db = getDb();
  const npcs = db.prepare("SELECT id FROM npcs").all() as Array<{ id: string }>;

  return npcs.map((npc) => ({ id: npc.id }));
};

interface PlacementRow {
  zone_name: string | null;
  health_base: number;
  health_per_level: number;
  improve_faction: string;
  decrease_faction: string;
  welcome_messages: string;
  shout_messages: string;
  has_quests: number;
}

/** Group spawns with the same values and collect their zones. */
function groupByValues<T extends object>(
  rows: readonly PlacementRow[],
  pick: (row: PlacementRow) => T,
): Array<T & { zone_names: string[] }> {
  const groups = new Map<string, T & { zone_names: string[] }>();
  for (const row of rows) {
    const values = pick(row);
    const key = JSON.stringify(values);
    const group = groups.get(key) ?? { ...values, zone_names: [] };
    if (row.zone_name && !group.zone_names.includes(row.zone_name))
      group.zone_names.push(row.zone_name);
    groups.set(key, group);
  }
  return [...groups.values()];
}

const defaultRoles: NpcRoles = {
  is_merchant: false,
  is_quest_giver: false,
  can_repair_equipment: false,
  is_bank: false,
  is_skill_master: false,
  is_veteran_master: false,
  is_reset_attributes: false,
  is_soul_binder: false,
  is_inkeeper: false,
  is_taskgiver_adventurer: false,
  is_barber: false,
  is_merchant_adventurer: false,
  is_recruiter_mercenaries: false,
  is_guard: false,
  is_faction_vendor: false,
  is_essence_trader: false,
  is_priestess: false,
  is_augmenter: false,
  is_guild_management: false,
  is_renewal_sage: false,
  is_teleporter: false,
  is_chambers_of_chaos_keeper: false,
  is_villager: false,
};

export const load: PageServerLoad = async ({
  params,
}): Promise<NpcDetailPageData> => {
  const db = getDb();

  const npcRaw = db
    .prepare("SELECT * FROM npcs WHERE id = ?")
    .get(params.id) as Record<string, unknown> | undefined;

  if (!npcRaw) {
    throw error(404, `NPC not found: ${params.id}`);
  }

  // Parse JSON fields - all denormalized with names included
  const roles: NpcRoles = npcRaw.roles
    ? JSON.parse(npcRaw.roles as string)
    : defaultRoles;

  const membershipRows = db
    .prepare(
      `
    SELECT q.id, q.name, q.level_required, q.level_recommended,
      q.veteran_level_recommended, q.is_adventurer_quest, q.is_main_quest,
      q.is_epic_quest, q.is_repeatable, q.display_type,
      m.role, MIN(m.ordinal) AS ordinal
    FROM npc_quest_memberships m
    JOIN quests q ON q.id = m.quest_id WHERE m.npc_id = ?
    GROUP BY m.role, q.id
    ORDER BY m.role, ordinal
  `,
    )
    .all(params.id) as Array<Stored<NpcQuestOffered> & { role: string }>;
  const classRequirements = db
    .prepare(
      `
    SELECT r.quest_id, c.name FROM quest_class_requirements r
    JOIN classes c ON c.id = r.class_id
    WHERE EXISTS (SELECT 1 FROM npc_quest_memberships m WHERE m.quest_id = r.quest_id AND m.npc_id = ?)
    ORDER BY r.ordinal
  `,
    )
    .all(params.id) as Array<{ quest_id: string; name: string }>;
  const acquisition = await loadAcquisition(db, {
    kind: "providers",
    providers: [{ kind: "npcs", id: params.id }],
  });
  const questMemberships = membershipRows.map((quest) => ({
    ...quest,
    is_adventurer_quest: Boolean(quest.is_adventurer_quest),
    is_main_quest: Boolean(quest.is_main_quest),
    is_epic_quest: Boolean(quest.is_epic_quest),
    is_repeatable: Boolean(quest.is_repeatable),
    class_requirements: classRequirements
      .filter((row) => row.quest_id === quest.id)
      .map((row) => row.name),
    seasons: projectQuestSeasons(acquisition, quest.id),
  }));
  const questsOffered = questMemberships.filter((row) => row.role === "offer");
  const questsCompletedHere = questMemberships.filter(
    (row) => row.role === "complete",
  );
  const redactedQuests = { offer: 0, complete: 0 };
  for (const row of db
    .prepare("SELECT role, quests FROM redacted_quest_npcs WHERE npc_id = ?")
    .all(params.id) as Array<{ role: "offer" | "complete"; quests: number }>)
    redactedQuests[row.role] = row.quests;

  const vendorMethods = [...acquisition.methodViews.values()].filter(
    (method) =>
      method.kind === "vendor" &&
      method.providers.some(
        (provider) =>
          provider.ref.kind === "npcs" && provider.ref.id === params.id,
      ),
  );
  // A vendor row is the offered item, as the trade window shows it. A pack's page lists the contents a purchase delivers.
  const offers = vendorMethods.flatMap((method) => {
    const itemId = String(method.detail.offered_item_id);
    const item = db
      .prepare(
        `
      SELECT i.name, i.quality, i.tooltip_html, i.faction_required_to_buy,
             i.faction_required_tier_name, va.public_path AS visual_public_path
      FROM items i LEFT JOIN visual_assets va
        ON va.domain = 'item' AND va.entity_id = i.id AND va.kind = 'icon'
      WHERE i.id = ?
    `,
      )
      .get(itemId) as {
      name: string;
      quality: number;
      tooltip_html: string | null;
      faction_required_to_buy: number;
      faction_required_tier_name: string | null;
      visual_public_path: string | null;
    };
    const costs = method.costGroups.flatMap((group) => group.inputs);
    const currency = costs.find((input) => input.resource_kind === "item");
    const gold = costs.find((input) => input.resource_kind === "gold");
    const currencyName = currency?.withheld
      ? "Redacted item"
      : currency?.item_id
        ? (
            db
              .prepare("SELECT name FROM items WHERE id = ?")
              .get(currency.item_id) as { name: string }
          ).name
        : null;
    const seasons = projectMethodSeasons(acquisition, method);
    const offer: NpcItemSold = {
      item_id: itemId,
      item_name: item.name,
      quality: item.quality,
      tooltip_html: item.tooltip_html,
      visual_public_path: item.visual_public_path,
      price: currency?.amount ?? gold?.amount ?? 0,
      currency_item_id: currency?.withheld ? null : (currency?.item_id ?? null),
      currency_item_name: currencyName,
      faction_required: vendorStanding({ roles }, item),
      faction_tier_name: item.faction_required_tier_name,
    };
    return (seasons.length ? seasons : [null]).map((season) => ({
      offer,
      season,
    }));
  });
  // The game's sale list can repeat an identical offer, which the page lists once.
  const uniqueOffers = [
    ...new Map(
      offers.map((entry) => [
        `${entry.offer.item_id}:${entry.offer.currency_item_id}:${entry.offer.price}:${entry.season}`,
        entry,
      ]),
    ).values(),
  ];
  const itemsSold = uniqueOffers
    .filter((entry) => entry.season === null)
    .map((entry) => entry.offer);
  const seasonalStock = (Object.keys(SEASON_ORDER) as Season[])
    .map((season) => ({
      season,
      items: uniqueOffers
        .filter((entry) => entry.season === season)
        .map((entry) => entry.offer),
    }))
    .filter((group) => group.items.length > 0);

  const aggroMessages: string[] = npcRaw.aggro_messages
    ? JSON.parse(npcRaw.aggro_messages as string)
    : [];

  // Get spawn locations
  const spawns = db
    .prepare(
      `
    SELECT DISTINCT
      ns.zone_id,
      z.name as zone_name,
      ns.sub_zone_id,
      zt.name as sub_zone_name
    FROM npc_spawns ns
    JOIN zones z ON z.id = ns.zone_id
    LEFT JOIN zone_triggers zt ON zt.id = ns.sub_zone_id
    WHERE ns.npc_id = ?
    ORDER BY z.name
  `,
    )
    .all(params.id) as NpcSpawnLocation[];
  for (const spawn of spawns)
    spawn.sub_zone_name =
      distinctSubzoneName(spawn.zone_name, spawn.sub_zone_name) ?? null;

  // Get respawn dungeon info if applicable
  let respawnDungeonName: string | null = null;
  let respawnDungeonZoneId: string | null = null;
  const respawnDungeonId = npcRaw.respawn_dungeon_id as number;
  if (respawnDungeonId > 0) {
    const dungeonData = db
      .prepare("SELECT id, name FROM zones WHERE zone_id = ?")
      .get(respawnDungeonId) as { id: string; name: string } | undefined;
    respawnDungeonName = dungeonData?.name || null;
    respawnDungeonZoneId = dungeonData?.id || null;
  }

  // Get teleport routes from spawns
  const teleportRows = db
    .prepare(
      `
      SELECT
        ns.zone_id as from_zone_id,
        fz.name as from_zone_name,
        ns.teleport_zone_id as to_zone_id,
        tz.name as to_zone_name,
        ns.teleport_price as price
      FROM npc_spawns ns
      JOIN zones fz ON fz.id = ns.zone_id
      JOIN zones tz ON tz.id = ns.teleport_zone_id
      WHERE ns.npc_id = ? AND ns.teleport_zone_id IS NOT NULL
      ORDER BY fz.name
    `,
    )
    .all(params.id) as Array<{
    from_zone_id: string;
    from_zone_name: string;
    to_zone_id: string;
    to_zone_name: string;
    price: number;
  }>;
  const teleportRoutes = teleportRows.map((r) => ({
    fromZoneId: r.from_zone_id,
    fromZoneName: r.from_zone_name,
    toZoneId: r.to_zone_id,
    toZoneName: r.to_zone_name,
    price: r.price || 0,
  }));

  const npc: NpcInfo = {
    id: npcRaw.id as string,
    name: npcRaw.name as string,
    faction: npcRaw.faction as string | null,
    race: npcRaw.race as string | null,
    roles,

    // Base stats
    level: (npcRaw.level as number) || 1,
    mana: (npcRaw.mana as number) || 0,

    // Combat stats
    damage: (npcRaw.damage as number) || 0,
    magic_damage: (npcRaw.magic_damage as number) || 0,
    defense: (npcRaw.defense as number) || 0,
    magic_resist: (npcRaw.magic_resist as number) || 0,
    poison_resist: (npcRaw.poison_resist as number) || 0,
    fire_resist: (npcRaw.fire_resist as number) || 0,
    cold_resist: (npcRaw.cold_resist as number) || 0,
    disease_resist: (npcRaw.disease_resist as number) || 0,
    block_chance: (npcRaw.block_chance as number) || 0,
    critical_chance: (npcRaw.critical_chance as number) || 0,
    accuracy: (npcRaw.accuracy as number) || 0,

    // Stat scaling
    mana_base: (npcRaw.mana_base as number) || 0,
    mana_per_level: (npcRaw.mana_per_level as number) || 0,
    damage_base: (npcRaw.damage_base as number) || 0,
    damage_per_level: (npcRaw.damage_per_level as number) || 0,
    magic_damage_base: (npcRaw.magic_damage_base as number) || 0,
    magic_damage_per_level: (npcRaw.magic_damage_per_level as number) || 0,
    defense_base: (npcRaw.defense_base as number) || 0,
    defense_per_level: (npcRaw.defense_per_level as number) || 0,
    magic_resist_base: (npcRaw.magic_resist_base as number) || 0,
    magic_resist_per_level: (npcRaw.magic_resist_per_level as number) || 0,
    poison_resist_base: (npcRaw.poison_resist_base as number) || 0,
    poison_resist_per_level: (npcRaw.poison_resist_per_level as number) || 0,
    fire_resist_base: (npcRaw.fire_resist_base as number) || 0,
    fire_resist_per_level: (npcRaw.fire_resist_per_level as number) || 0,
    cold_resist_base: (npcRaw.cold_resist_base as number) || 0,
    cold_resist_per_level: (npcRaw.cold_resist_per_level as number) || 0,
    disease_resist_base: (npcRaw.disease_resist_base as number) || 0,
    disease_resist_per_level: (npcRaw.disease_resist_per_level as number) || 0,
    block_chance_base: (npcRaw.block_chance_base as number) || 0,
    block_chance_per_level: (npcRaw.block_chance_per_level as number) || 0,
    critical_chance_base: (npcRaw.critical_chance_base as number) || 0,
    critical_chance_per_level:
      (npcRaw.critical_chance_per_level as number) || 0,
    accuracy_base: (npcRaw.accuracy_base as number) || 0,
    accuracy_per_level: (npcRaw.accuracy_per_level as number) || 0,

    // Combat flags
    invincible: Boolean(npcRaw.invincible),
    see_invisibility: Boolean(npcRaw.see_invisibility),
    is_summonable: Boolean(npcRaw.is_summonable),
    flee_on_low_hp: Boolean(npcRaw.flee_on_low_hp),
    season: npcRaw.season as Season | null,
    is_notable: Boolean(npcRaw.is_notable),

    // Respawn and behavior
    respawn_time: (npcRaw.respawn_time as number | null) ?? 600,
    respawn_probability: (npcRaw.respawn_probability as number | null) ?? 1.0,
    gold_required_respawn_dungeon:
      (npcRaw.gold_required_respawn_dungeon as number) || 0,

    // Loot
    // Source: server-scripts/Npc.cs:OnDeath — gold is Random.Range(lootGoldMin, lootGoldMax), which never returns the maximum.
    gold_min: (npcRaw.gold_min as number) || 0,
    gold_max: Math.max(
      (npcRaw.gold_min as number) || 0,
      ((npcRaw.gold_max as number) || 0) - 1,
    ),
    probability_drop_gold: (npcRaw.probability_drop_gold as number) || 0,

    // Messages
    aggro_messages: aggroMessages,
    aggro_message_probability:
      (npcRaw.aggro_message_probability as number) || 0,
  };

  // An NPC without a spawn has these values in the npcs table.
  const placed = db
    .prepare(
      `SELECT z.name AS zone_name, s.health_base, s.health_per_level,
         s.improve_faction, s.decrease_faction, s.welcome_messages, s.shout_messages,
         EXISTS (SELECT 1 FROM npc_quest_memberships q WHERE q.npc_spawn_id = s.id) AS has_quests
       FROM npc_spawns s JOIN zones z ON z.id = s.zone_id
       WHERE s.npc_id = ? ORDER BY z.name, s.id`,
    )
    .all(params.id) as PlacementRow[];
  const placementRows = placed.length
    ? placed
    : [{ ...(npcRaw as unknown as PlacementRow), zone_name: null }];
  const placements = groupByValues(
    placementRows,
    ({ health_base, health_per_level }) => ({ health_base, health_per_level }),
  );
  const reputation = (["improve_faction", "decrease_faction"] as const).flatMap(
    (list) => {
      const groups = groupByValues(placementRows, (row) => ({
        factions: JSON.parse(row[list]) as string[],
      }));
      return groups.flatMap(({ zone_names, factions }) =>
        npcKillReputation({
          ...npc,
          improve_faction: [],
          decrease_faction: [],
          [list]: factions,
        }).map((effect) =>
          groups.length > 1 ? { ...effect, zones: zone_names } : effect,
        ),
      );
    },
  );
  const messageGroups = groupByValues(
    placementRows,
    ({ welcome_messages, shout_messages }) => ({
      welcome_messages: JSON.parse(welcome_messages) as string[],
      shout_messages: JSON.parse(shout_messages) as string[],
    }),
  );
  const messages: NpcMessages[] = messageGroups
    .map(({ zone_names, ...texts }) => ({
      ...texts,
      zones: messageGroups.length > 1 ? zone_names : null,
    }))
    .filter(
      (group) =>
        group.welcome_messages.length > 0 || group.shout_messages.length > 0,
    );
  const questZones =
    questMemberships.length > 0 && placed.some((row) => !row.has_quests)
      ? [
          ...new Set(
            placed.flatMap((row) =>
              row.has_quests && row.zone_name ? [row.zone_name] : [],
            ),
          ),
        ]
      : null;

  const visualAsset =
    (db
      .prepare(
        `SELECT public_path, width, height, source_field, source_type
         FROM visual_assets
         WHERE domain = 'npc' AND entity_id = ? AND kind = 'primary'`,
      )
      .get(params.id) as EntityVisualAsset | undefined) ?? null;

  // Source: server-scripts/AmbientWorldPopulation.cs:Spawn; server-scripts/AmbientAdventurer.cs:Initialize — the game rolls each copy's level and name and gives it the look of one appearance template.
  const rolled: NpcRollRules | null =
    npcRaw.rolled_level_min == null
      ? null
      : {
          levelMin: npcRaw.rolled_level_min as number,
          levelMax: npcRaw.rolled_level_max as number,
          playerLevelOffset:
            (npcRaw.rolled_player_level_offset as number | null) ?? null,
          generatedName: Boolean(npcRaw.generated_name),
          looks: (
            db
              .prepare(
                `SELECT n.id, n.name, n.race,
                        va.public_path, va.width, va.height, va.source_field, va.source_type
                 FROM npc_looks l
                 JOIN npcs n ON n.id = l.look_npc_id
                 LEFT JOIN visual_assets va
                   ON va.domain = 'npc' AND va.entity_id = n.id AND va.kind = 'primary'
                 WHERE l.npc_id = ?
                 ORDER BY n.race, n.name`,
              )
              .all(params.id) as Array<{
              id: string;
              name: string;
              race: string | null;
              public_path: string | null;
              width: number | null;
              height: number | null;
              source_field: string | null;
              source_type: string | null;
            }>
          ).map((row) => ({
            id: row.id,
            name: row.name,
            race: row.race,
            image:
              row.public_path !== null &&
              row.width !== null &&
              row.height !== null &&
              row.source_field !== null &&
              row.source_type !== null
                ? {
                    public_path: row.public_path,
                    width: row.width,
                    height: row.height,
                    source_field: row.source_field,
                    source_type: row.source_type,
                  }
                : null,
          })),
        };

  // Source: server-scripts/SummonMonster.cs:AreAllPlaceholdersDead,Update.
  const summonTriggers = db
    .prepare(
      `
    SELECT st.id AS trigger_id, z.id AS zone_id, z.name AS zone_name,
      m.id AS monster_id, m.name AS monster_name, COUNT(*) AS count
    FROM summon_triggers st
    JOIN npc_spawns target ON target.id = st.summoned_npc_spawn_id
    JOIN zones z ON z.id = st.zone_id
    JOIN summon_trigger_placeholders p ON p.trigger_id = st.id
    JOIN monster_spawns ms ON ms.id = p.spawn_id
    JOIN monsters m ON m.id = ms.monster_id
    WHERE target.npc_id = ?
    GROUP BY st.id, m.id
    ORDER BY z.name, m.name
  `,
    )
    .all(params.id) as NpcDetailPageData["summonTriggers"];

  const zoneNames = [...new Set(spawns.map((spawn) => spawn.zone_name))];
  const description = npcDescription(
    {
      name: npc.name,
      season: npc.season,
      faction: npc.faction,
      roles,
      questCount: questsOffered.length + redactedQuests.offer,
      level: npc.level,
      sub_zone_name: spawns.length === 1 ? spawns[0].sub_zone_name : null,
      kill_reputation_summary: reputation
        .map(
          (effect) =>
            `Killing this NPC${effect.zones ? ` in ${effect.zones.join(" and ")}` : ""} ${effect.direction === "improve" ? "grants" : "costs"} ${formatNumber(effect.amount_min)} reputation with ${effect.factions.join(" and ")}.`,
        )
        .join(" "),
      roams: rolled !== null && spawns.length === 0,
    },
    zoneNames,
  );

  return {
    npc,
    placements,
    reputation,
    messages,
    questZones,
    factionIds: getFactionIdsByName(),
    description,
    questsOffered,
    questsCompletedHere,
    redactedQuests,
    itemsSold,
    seasonalStock,
    spawns,
    summonTriggers,
    respawnDungeonName,
    respawnDungeonZoneId,
    teleportRoutes,
    visualAsset,
    rolled,
  };
};
