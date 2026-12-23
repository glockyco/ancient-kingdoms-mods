import { getItemLinkData } from "#lib/server/entity-image-paths.ts";
import { useEffect } from "#lib/server/recipe-book.ts";
import { readProfession, type Profession } from "#lib/queries/professions.ts";
import { acquisitionQuery } from "#lib/server/acquisition.ts";
import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";
import type { ObtainabilityNode } from "#lib/types/recipes.ts";
import {
  getRecipeDefinitions,
  buildRecipeObtainabilityTree,
} from "#lib/server/obtainability.ts";
import { statField, statFieldName } from "#lib/stats.ts";

export const prerender = true;

interface ScrollEffect {
  item_id: string;
  item_name: string;
  tooltip_html: string | null;
  quality: number;
  skill_id: string;
  skill_name: string;
  skill_type: string;
  skill_max_level: number;
  skill_is_dispel: boolean;
  scaling_labels: string[];
}

interface ScribingRecipe extends ScrollEffect {
  stations: string[];
  homes: string[];
  recipe_id: string;
  obtainabilityTree: ObtainabilityNode;
}

interface StationLocation {
  id: string;
  zone_id: string;
  zone_name: string;
  sub_zone_name: string | null;
}

interface ScrollMasteryPageData {
  profession: Profession;
  recipes: ScribingRecipe[];
  other: ScrollEffect[];
  repairs: { id: string; name: string; effect: string | null }[];
  items: ReturnType<typeof getItemLinkData>;
  locations: StationLocation[];
  homeNames: Record<string, string>;
}

interface RawScrollEffect {
  item_id: string;
  item_name: string;
  tooltip_html: string | null;
  quality: number;
  recipe_id: string | null;
  skill_id: string;
  skill_name: string;
  skill_type: string;
  skill_max_level: number;
  skill_is_dispel: number;
  duration_per_level: number;
  damage: string | null;
  damage_percent: string | null;
  heals_health: string | null;
  heals_mana: string | null;
  cooldown: string | null;
  cast_time: string | null;
  cast_range: string | null;
  stun_chance: string | null;
  stun_time: string | null;
  fear_chance: string | null;
  fear_time: string | null;
  defense_bonus: string | null;
  ward_bonus: string | null;
  magic_resist_bonus: string | null;
  damage_bonus: string | null;
  magic_damage_bonus: string | null;
  speed_bonus: string | null;
  healing_per_second_bonus: string | null;
  haste_bonus: string | null;
  damage_over_time_type: string | null;
  spell_haste_bonus: string | null;
}

const SCALING_FIELDS: Array<{ key: keyof RawScrollEffect; label: string }> = [
  { key: "damage", label: "Damage" },
  { key: "damage_percent", label: "Damage %" },
  { key: "heals_health", label: "Healing" },
  { key: "heals_mana", label: "Mana Heal" },
  { key: "cooldown", label: "Cooldown" },
  { key: "cast_time", label: "Cast Time" },
  { key: "cast_range", label: "Range" },
  { key: "stun_chance", label: "Stun Chance" },
  { key: "stun_time", label: "Stun Duration" },
  { key: "fear_chance", label: "Fear Chance" },
  { key: "fear_time", label: "Fear Duration" },
  ...(
    [
      "defense_bonus",
      "ward_bonus",
      "magic_resist_bonus",
      "damage_bonus",
      "magic_damage_bonus",
      "speed_bonus",
      "haste_bonus",
      "spell_haste_bonus",
      "healing_per_second_bonus",
    ] satisfies (keyof RawScrollEffect)[]
  ).map((key) => ({ key, label: statFieldName(statField("skill", key)) })),
];

function parseLinear(json: string | null): {
  base_value?: unknown;
  bonus_per_level?: unknown;
} | null {
  if (!json) return null;

  try {
    return JSON.parse(json) as {
      base_value?: unknown;
      bonus_per_level?: unknown;
    };
  } catch {
    return null;
  }
}

function scalingLabels(row: RawScrollEffect): string[] {
  const labels: string[] = [];

  if (row.duration_per_level !== 0) {
    labels.push("Duration");
  }

  for (const field of SCALING_FIELDS) {
    const value = parseLinear(row[field.key] as string | null);
    if (
      typeof value?.bonus_per_level === "number" &&
      value.bonus_per_level !== 0
    ) {
      if (
        field.key === "healing_per_second_bonus" &&
        typeof value?.base_value === "number" &&
        value.base_value < 0
      ) {
        const debuff =
          row.skill_type === "target_debuff" ||
          row.skill_type === "area_debuff";
        if (debuff && !row.damage_over_time_type) {
          throw new Error(
            `Missing damage type for scroll effect ${row.skill_id}`,
          );
        }
        labels.push(
          statFieldName(statField("skill", field.key), "character", {
            damageType: debuff ? row.damage_over_time_type! : undefined,
            drain: !debuff,
          }),
        );
      } else {
        labels.push(field.label);
      }
    }
  }

  if (row.skill_is_dispel) {
    labels.push("Cleanse Resist Reduction");
  }

  return labels;
}

function toScrollEffect(row: RawScrollEffect): ScrollEffect {
  return {
    item_id: row.item_id,
    item_name: row.item_name,
    tooltip_html: row.tooltip_html,
    quality: row.quality,
    skill_id: row.skill_id,
    skill_name: row.skill_name,
    skill_type: row.skill_type,
    skill_max_level: row.skill_max_level,
    skill_is_dispel: Boolean(row.skill_is_dispel),
    scaling_labels: scalingLabels(row),
  };
}

export const load: PageServerLoad =
  async (): Promise<ScrollMasteryPageData> => {
    const db = getDb();

    const profession = await readProfession(
      acquisitionQuery(db),
      "scroll_mastery",
    );

    const rawScrollEffects = db
      .prepare(
        `
    SELECT
      i.id AS item_id,
      i.name AS item_name,
      i.tooltip_html,
      i.quality,
      sr.id AS recipe_id,
      s.id AS skill_id,
      s.name AS skill_name,
      s.skill_type,
      s.max_level AS skill_max_level,
      s.is_dispel AS skill_is_dispel,
      s.duration_per_level,
      s.damage,
      s.damage_percent,
      s.heals_health,
      s.heals_mana,
      s.cooldown,
      s.cast_time,
      s.cast_range,
      s.stun_chance,
      s.stun_time,
      s.fear_chance,
      s.fear_time,
      s.defense_bonus,
      s.ward_bonus,
      s.magic_resist_bonus,
      s.damage_bonus,
      s.magic_damage_bonus,
      s.speed_bonus,
      s.haste_bonus,
      s.spell_haste_bonus,
      s.healing_per_second_bonus,
      s.damage_over_time_type
    FROM items i
    JOIN skills s ON s.id = i.scroll_skill_id
    LEFT JOIN scribing_recipes sr ON sr.result_item_id = i.id
    WHERE i.item_type = 'scroll'
      AND i.scroll_skill_id IS NOT NULL
    ORDER BY sr.id IS NULL, i.name
  `,
      )
      .all() as RawScrollEffect[];

    const definitions = await getRecipeDefinitions(
      db,
      rawScrollEffects.flatMap((row) => (row.recipe_id ? [row.recipe_id] : [])),
    );
    const recipes: ScribingRecipe[] = [];
    for (const row of rawScrollEffects) {
      for (const definition of definitions.filter(
        (definition) =>
          definition.id === row.recipe_id && definition.type === "Scribing",
      )) {
        recipes.push({
          ...toScrollEffect(row),
          recipe_id: definition.method_id,
          stations: definition.providers.map((station) => station.id),
          homes: [
            ...new Set(
              definition.method.homeProviders.map((p) => p.structure_item_id),
            ),
          ],
          obtainabilityTree: await buildRecipeObtainabilityTree(db, definition),
        });
      }
    }

    const locations = db
      .prepare(
        `
    SELECT DISTINCT s.id, s.zone_id, s.zone_name, s.sub_zone_name
    FROM scribing_tables s
    JOIN acquisition_providers_scribing_tables p ON p.scribing_table_id=s.id
    JOIN acquisition_recipe_details d ON d.id=p.method_id
    WHERE d.display_kind='scribing'
    ORDER BY s.zone_name, s.sub_zone_name
  `,
      )
      .all() as StationLocation[];

    const other = rawScrollEffects
      .filter((row) => !row.recipe_id)
      .map(toScrollEffect);
    const repairs = db
      .prepare(
        "SELECT id,name FROM items WHERE is_repair_kit=1 ORDER BY quality,name",
      )
      .all() as { id: string; name: string }[];
    const items = getItemLinkData(db, [
      ...rawScrollEffects.map((row) => row.item_id),
      ...repairs.map((row) => row.id),
      ...recipes.flatMap((row) => row.homes),
    ]);
    return {
      profession,
      items,
      other,
      repairs: repairs.map((row) => ({
        ...row,
        effect: useEffect(items[row.id].tooltipHtml),
      })),
      recipes,
      locations,
      homeNames: Object.fromEntries(
        (
          db
            .prepare(
              "SELECT DISTINCT i.id,i.name FROM items i JOIN acquisition_home_providers p ON p.structure_item_id=i.id",
            )
            .all() as { id: string; name: string }[]
        ).map((row) => [row.id, row.name]),
      ),
    };
  };
