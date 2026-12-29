import type { KilledCreature } from "#lib/utils/killReputation.ts";
import { query, queryOne } from "#lib/db.server.ts";
import type { NpcRoles } from "#lib/types/npcs.ts";
import {
  questReputationGain,
  type ReputationTier,
} from "#lib/utils/reputation.ts";

// Source: server-scripts/PlayerQuests.cs:TryCompleteQuest — ordinary hand-ins credit the starting NPC's faction.
const questGivers = `FROM quests q
 JOIN npc_quest_memberships o ON o.quest_id=q.id AND o.role='offer'
 JOIN npcs giver ON giver.id=o.npc_id
 WHERE q.is_adventurer_quest=0 AND q.level_recommended>0
 AND EXISTS (SELECT 1 FROM acquisition_quest_details d JOIN acquisition_methods a ON a.id=d.id
 WHERE d.quest_id=q.id AND d.phase='complete' AND a.rooted=1)`;

/** The faction changes for killing an NPC, per spawn. */
const npcKillFactions = `(
  SELECT npc_id, improve_faction, decrease_faction FROM npc_spawns
  UNION
  SELECT id, improve_faction, decrease_faction FROM npcs WHERE improve_faction IS NOT NULL)`;

export interface FactionListView {
  id: string;
  name: string;
  member_count: number;
  monster_source_count: number;
  npc_source_count: number;
  chest_source_count: number;
  quest_source_count: number;
  house_count: number;
  gated_item_count: number;
}

export interface FactionMonsterRow {
  id: string;
  name: string;
  visual_public_path: string | null;
  level_min: number;
  level_max: number;
  creatures: KilledCreature[];
  is_boss: boolean;
  is_elite: boolean;
  is_fabled: boolean;
}

export interface FactionNpcKillRow {
  id: string;
  name: string;
  visual_public_path: string | null;
  level: number;
  is_notable: boolean;
  invincible: boolean;
  improve_faction: string[];
  decrease_faction: string[];
}

export interface FactionMemberRow {
  id: string;
  name: string;
  visual_public_path: string | null;
  level: number;
  roles: NpcRoles;
}

export interface FactionChestRow {
  id: string;
  name: string;
  visual_public_path: string | null;
  zone_id: string | null;
  zone_name: string | null;
}

export interface FactionQuestGrantRow {
  id: string;
  name: string;
  level_recommended: number;
  veteran_level_recommended: number;
  gain: number;
}

export interface FactionInvasionGrantRow {
  /** The city slug the Regional Events page anchors each invasion row on. */
  city: string;
  city_name: string;
  zone_id: string;
  zone_name: string;
  gain: number;
}

export interface FactionVendorRow {
  id: string;
  name: string;
  visual_public_path: string | null;
}

export interface FactionGatedItemRow {
  id: string;
  name: string;
  quality: number;
  visual_public_path: string | null;
  tooltip_html: string | null;
  vendor_visual_public_path: string | null;
  faction_required_to_buy: number;
  faction_required_tier_name: string | null;
  vendor_id: string;
  vendor_name: string;
}

export interface FactionHouseRow {
  id: string;
  name: string;
  base_price: number;
  faction_required: number;
  zone_id: string | null;
  zone_name: string | null;
}

export interface FactionQuestRequirementRow {
  id: string;
  name: string;
  required_value: number;
  giver_id: string | null;
  giver_name: string | null;
  givers: { id: string; name: string }[];
  /** A placeholder row for this many redacted quests, which it does not name. */
  redacted?: number;
}

export interface FactionDetail {
  id: string;
  name: string;
  monstersImprove: FactionMonsterRow[];
  monstersDecrease: FactionMonsterRow[];
  npcKillsImprove: FactionNpcKillRow[];
  npcKillsDecrease: FactionNpcKillRow[];
  chests: FactionChestRow[];
  questGrants: FactionQuestGrantRow[];
  invasionGrants: FactionInvasionGrantRow[];
  members: FactionMemberRow[];
  vendors: FactionVendorRow[];
  gatedItems: FactionGatedItemRow[];
  houses: FactionHouseRow[];
  questRequirements: FactionQuestRequirementRow[];
  /** Redacted quests that require standing with the faction, counted without names. */
  redactedQuestRequirements: number;
}

/**
 * Every cross-table faction column stores the faction's display name, not its
 * id — including `houses.faction_id`. Only `factions.id` and the route slug use
 * the id, so each section query below is parameterised by name.
 */
export function getFactionsList(): FactionListView[] {
  return query<FactionListView>(
    `SELECT f.id, f.name,
      (SELECT COUNT(*) FROM npcs n WHERE n.faction = f.name) AS member_count,
      (SELECT COUNT(DISTINCT d.monster_id)
       FROM acquisition_kill_details d
       JOIN acquisition_methods am ON am.id = d.id AND am.rooted = 1
       JOIN monsters m ON m.id = d.monster_id AND m.is_dummy = 0
       JOIN monster_encounters e ON e.monster_id = m.id
       JOIN json_each(e.improve_faction) benefit
       WHERE benefit.value = f.name) AS monster_source_count,
      (SELECT COUNT(*) FROM npcs n
       WHERE n.invincible = 0
         AND EXISTS (SELECT 1 FROM ${npcKillFactions} kill, json_each(kill.improve_faction) je
                     WHERE kill.npc_id = n.id AND je.value = f.name)) AS npc_source_count,
      (SELECT COUNT(DISTINCT p.chest_id)
       FROM acquisition_providers_chests p
       JOIN acquisition_methods am ON am.id = p.method_id AND am.rooted = 1
       JOIN acquisition_faction_effects e ON e.method_id = am.id
       WHERE e.faction_id = f.id AND e.delta > 0) AS chest_source_count,
      (SELECT COUNT(DISTINCT q.id) ${questGivers}
       AND giver.faction = f.name) AS quest_source_count,
      (SELECT COUNT(*) FROM houses h WHERE h.faction_id = f.name) AS house_count,
      (SELECT COUNT(DISTINCT i.id) FROM items i
         JOIN acquisition_vendor_details v ON v.offered_item_id = i.id
         JOIN acquisition_methods am ON am.id = v.id AND am.kind = 'vendor' AND am.rooted = 1
         JOIN acquisition_providers_npcs p ON p.method_id = am.id
         JOIN npcs n ON n.id = p.npc_id
       WHERE n.faction = f.name AND i.faction_required_to_buy > 0) AS gated_item_count
    FROM factions f
    ORDER BY f.name`,
  );
}

export interface FactionNavItem {
  id: string;
  name: string;
}

/** Every faction, for the sibling navigation on a detail page. */
export function getFactionNav(): FactionNavItem[] {
  return query<FactionNavItem>("SELECT id, name FROM factions ORDER BY name");
}

/**
 * Display name to route id, for pages that only hold a faction's name and want
 * to link to `/factions/[id]`. Names not in the table are simply absent.
 */
export function getFactionIdsByName(): Record<string, string> {
  const rows = query<FactionNavItem>("SELECT id, name FROM factions");
  return Object.fromEntries(rows.map((row) => [row.name, row.id]));
}

interface ReputationTierRow extends Omit<ReputationTier, "is_hostile"> {
  is_hostile: number;
}

export function getReputationTiers(): ReputationTier[] {
  return query<ReputationTierRow>(
    `SELECT id, name, min_value, max_value, is_hostile
     FROM reputation_tiers
     ORDER BY id`,
  ).map((tier) => ({ ...tier, is_hostile: Boolean(tier.is_hostile) }));
}

interface RawMonsterRow extends Omit<FactionMonsterRow, "creatures"> {
  creatures: string;
}

/** Faction lists that contain only this faction, for a table about this faction. */
const effectOn = (factionName: string, direction: "improve" | "decrease") => ({
  improve_faction: direction === "improve" ? [factionName] : [],
  decrease_faction: direction === "decrease" ? [factionName] : [],
});

function getMonsters(
  factionName: string,
  direction: "improve" | "decrease",
): FactionMonsterRow[] {
  const column = `${direction}_faction`;
  const effect = effectOn(factionName, direction);
  return query<RawMonsterRow>(
    `SELECT m.id, m.name, va.public_path AS visual_public_path,
            m.level_min, m.level_max,
            kills.creatures, m.is_boss, m.is_elite, m.is_fabled
     FROM monsters m
     JOIN (
       SELECT monster_id, json_group_array(json_object('level', level, 'health', health)) AS creatures
       FROM (SELECT DISTINCT monster_id, level, health FROM monster_encounters e
             WHERE EXISTS (SELECT 1 FROM json_each(e.${column}) effect WHERE effect.value = ?))
       GROUP BY monster_id
     ) kills ON kills.monster_id = m.id
     LEFT JOIN visual_assets va
       ON va.domain = 'monster' AND va.entity_id = m.id AND va.kind = 'primary'
     WHERE m.is_dummy = 0 AND EXISTS (
       SELECT 1 FROM acquisition_kill_details d
       JOIN acquisition_methods am ON am.id = d.id AND am.rooted = 1
       WHERE d.monster_id = m.id
     )
     ORDER BY m.level_max DESC, m.name`,
    [factionName],
  ).map((row) => ({
    ...row,
    is_boss: Boolean(row.is_boss),
    is_elite: Boolean(row.is_elite),
    is_fabled: Boolean(row.is_fabled),
    creatures: (
      JSON.parse(row.creatures) as Pick<KilledCreature, "level" | "health">[]
    ).map((creature) => ({ ...creature, ...effect })),
  }));
}

/** NPCs whose kill changes the faction's reputation. Invincible NPCs cannot be killed. */
function getNpcKills(
  factionName: string,
  direction: "improve" | "decrease",
): FactionNpcKillRow[] {
  const effect = effectOn(factionName, direction);
  return query<
    Pick<FactionNpcKillRow, "id" | "name" | "visual_public_path" | "level"> & {
      is_notable: number;
    }
  >(
    `SELECT n.id, n.name, va.public_path AS visual_public_path,
            n.level, n.is_notable
     FROM npcs n
     LEFT JOIN visual_assets va
       ON va.domain = 'npc' AND va.entity_id = n.id AND va.kind = 'primary'
     WHERE n.invincible = 0 AND EXISTS (
       SELECT 1 FROM ${npcKillFactions} kill, json_each(kill.${direction}_faction) je
       WHERE kill.npc_id = n.id AND je.value = ?)
     ORDER BY n.level DESC, n.name`,
    [factionName],
  ).map((row) => ({
    ...row,
    is_notable: Boolean(row.is_notable),
    invincible: false,
    ...effect,
  }));
}

interface RawMemberRow extends Omit<FactionMemberRow, "roles"> {
  roles: string;
}

export function getFactionDetail(id: string): FactionDetail | null {
  const faction = queryOne<{ id: string; name: string }>(
    "SELECT id, name FROM factions WHERE id = ?",
    [id],
  );
  if (!faction) return null;

  const name = faction.name;

  const members = query<RawMemberRow>(
    `SELECT n.id, n.name, va.public_path AS visual_public_path,
            n.level, n.roles
     FROM npcs n
     LEFT JOIN visual_assets va
       ON va.domain = 'npc' AND va.entity_id = n.id AND va.kind = 'primary'
     WHERE n.faction = ?
     ORDER BY n.name`,
    [name],
  ).map((row) => ({ ...row, roles: JSON.parse(row.roles) as NpcRoles }));

  const vendors = query<FactionVendorRow>(
    `SELECT n.id, n.name, va.public_path AS visual_public_path
     FROM npcs n
     LEFT JOIN visual_assets va
       ON va.domain = 'npc' AND va.entity_id = n.id AND va.kind = 'primary'
     WHERE n.faction = ? AND json_extract(n.roles, '$.is_faction_vendor') = 1
     ORDER BY n.name`,
    [name],
  );

  const chests = query<FactionChestRow>(
    `SELECT DISTINCT c.id, c.name, va.public_path AS visual_public_path,
            c.zone_id, z.name AS zone_name
     FROM chests c
     LEFT JOIN visual_assets va
       ON va.domain = 'chest' AND va.entity_id = c.id AND va.kind = 'primary'
     LEFT JOIN zones z ON z.id = c.zone_id
     JOIN acquisition_providers_chests p ON p.chest_id = c.id
     JOIN acquisition_methods am ON am.id = p.method_id AND am.rooted = 1
     JOIN acquisition_faction_effects e ON e.method_id = am.id
     JOIN factions f ON f.id = e.faction_id
     WHERE f.name = ? AND e.delta <> 0
     ORDER BY z.name, c.name`,
    [name],
  );

  const questGrants = query<Omit<FactionQuestGrantRow, "gain">>(
    `SELECT DISTINCT q.id, q.name, q.level_recommended, q.veteran_level_recommended
     ${questGivers} AND giver.faction = ?
     ORDER BY q.level_recommended, q.veteran_level_recommended, q.name`,
    [name],
  ).map((row) => ({
    ...row,
    gain: questReputationGain(row.level_recommended),
  }));

  // Source: server-scripts/RegionalEvents.cs:GrantInvasionReputation — a successful defense raises the invasion's reward faction.
  const invasionGrants = query<FactionInvasionGrantRow>(
    `SELECT ri.city, ri.city_name, ri.zone_id, z.name AS zone_name, ri.faction_reward AS gain
     FROM regional_invasions ri
     JOIN zones z ON z.id = ri.zone_id
     WHERE ri.reward_faction_id = ?
     ORDER BY ri.city_name`,
    [faction.id],
  );

  const gatedItems = query<FactionGatedItemRow>(
    `SELECT DISTINCT i.id, i.name, i.quality, iva.public_path AS visual_public_path,
            i.tooltip_html, i.faction_required_to_buy,
            i.faction_required_tier_name, n.id AS vendor_id,
            n.name AS vendor_name, nva.public_path AS vendor_visual_public_path
     FROM items i
     LEFT JOIN visual_assets iva
       ON iva.domain = 'item' AND iva.entity_id = i.id AND iva.kind = 'icon'
     JOIN acquisition_vendor_details v ON v.offered_item_id = i.id
     JOIN acquisition_methods am ON am.id = v.id AND am.kind = 'vendor' AND am.rooted = 1
     JOIN acquisition_providers_npcs p ON p.method_id = am.id
     JOIN npcs n ON n.id = p.npc_id
     LEFT JOIN visual_assets nva
       ON nva.domain = 'npc' AND nva.entity_id = n.id AND nva.kind = 'primary'
     WHERE n.faction = ? AND i.faction_required_to_buy > 0
     ORDER BY i.faction_required_to_buy DESC, i.name`,
    [name],
  );

  const houses = query<FactionHouseRow>(
    `SELECT h.id, h.name, h.base_price, h.faction_required, h.zone_id,
            COALESCE(h.zone_name, z.name) AS zone_name
     FROM houses h
     LEFT JOIN zones z ON z.id = h.zone_id
     WHERE h.faction_id = ?
     ORDER BY h.base_price`,
    [name],
  );

  const questRequirementRows = query<
    Omit<FactionQuestRequirementRow, "givers">
  >(
    `SELECT q.id, q.name,
            req.standing AS required_value,
            n.id AS giver_id, n.name AS giver_name
     FROM quests q
     JOIN quest_faction_requirements req ON req.quest_id = q.id
     JOIN factions f ON f.id = req.faction_id
     LEFT JOIN npc_quest_memberships membership ON membership.quest_id = q.id AND membership.role = 'offer'
     LEFT JOIN npcs n ON n.id = membership.npc_id
     WHERE f.name = ?
     ORDER BY required_value DESC, q.name, n.name, n.id`,
    [name],
  );
  const requirementsByQuest = new Map<string, FactionQuestRequirementRow>();
  for (const { giver_id, giver_name, ...row } of questRequirementRows) {
    const key = JSON.stringify([row.id, row.required_value]);
    const requirement = requirementsByQuest.get(key) ?? {
      ...row,
      giver_id,
      giver_name,
      givers: [],
    };
    if (
      giver_id &&
      giver_name &&
      !requirement.givers.some((giver) => giver.id === giver_id)
    ) {
      requirement.givers.push({ id: giver_id, name: giver_name });
    }
    requirementsByQuest.set(key, requirement);
  }
  const questRequirements = [...requirementsByQuest.values()];
  const redactedQuestRequirements =
    query<{ quests: number }>(
      "SELECT quests FROM redacted_quest_factions WHERE faction_id = ?",
      [faction.id],
    )[0]?.quests ?? 0;

  return {
    id: faction.id,
    name,
    monstersImprove: getMonsters(name, "improve"),
    monstersDecrease: getMonsters(name, "decrease"),
    npcKillsImprove: getNpcKills(name, "improve"),
    npcKillsDecrease: getNpcKills(name, "decrease"),
    chests,
    questGrants,
    invasionGrants,
    members,
    vendors,
    gatedItems,
    houses,
    questRequirements,
    redactedQuestRequirements,
  };
}
