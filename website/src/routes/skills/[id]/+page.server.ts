import type { Stored } from "#lib/types/stored.ts";
import { nameContexts } from "#lib/server/name-context.ts";
import { formatNumber } from "#lib/utils/format.ts";
import { STAT_FIELDS } from "#lib/generated/stat-vocabulary.ts";
import { formatStat, formatStatField } from "#lib/stats.ts";

const skillStatFields = new Map(
  STAT_FIELDS.filter((field) => field.source === "skill").map((field) => [
    field.field,
    field,
  ]),
);
import { getDb, query, queryOne } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import { skillDescription } from "#lib/server/meta-description.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import type { PageServerLoad, EntryGenerator } from "./$types";
import type {
  SkillHazards,
  SkillDetailView,
  SkillItemSource,
  SkillMonster,
  SkillPet,
  SkillTrapUsage,
  SkillMechanicsSpec,
} from "#lib/types/skills.ts";
import { formatSkillEffect } from "#lib/utils/formatSkillEffect.ts";
import { skillEffectInput } from "#lib/skills/skillEffectInput.ts";
import {
  SKILL_DETAIL_COLUMNS,
  SKILL_DETAIL_JOINS,
  onlyHazardsApply,
  skillCastersFromRow,
  skillDetailFromRow,
} from "#lib/skills/skillDetail.ts";
import { skillMechanicsSpec } from "#lib/utils/skillMechanics.ts";
import type { AttackPowerExample } from "#lib/skills/mechanics-sections.ts";
import { rageCost } from "#lib/skills/skill-scaling.ts";
import {
  AURA_LABELS,
  MAX_CONVICTION,
  kindledMercySeconds,
  resonanceSeconds,
} from "#lib/skills/paladin-rules.ts";
import { WILD_STRIKE_SHARE_PER_RANK } from "#lib/calculation/attribute-rules.ts";
import { isLinearValue } from "#lib/skills/skill-format.ts";
import { linearAt, requireLinearValue } from "#lib/utils/linear-value.ts";
import type { EntityVisualAsset } from "#lib/types/visual-assets.ts";
import { getSkillCategoryKey } from "#lib/utils/skill-category.ts";
import { learningRanksFor } from "#lib/skills/learning.server.ts";
import type { Season } from "#lib/data/seasonal-events.ts";
import {
  loadShrines,
  loadVirtueRules,
  loadVirtues,
  type VirtueView,
} from "#lib/queries/virtues.server.ts";

export const prerender = true;

export const entries: EntryGenerator = () => {
  return query<{ id: string }>("SELECT id FROM skills").map((skill) => ({
    id: skill.id,
  }));
};

export interface SkillDetailPageData {
  nameContext?: string;
  skill: SkillDetailView;
  season: Season | null;
  /** The virtue whose shrines grant this skill as its blessing. */
  virtue:
    | (VirtueView & {
        rankZeroLabel: string;
        shrineZones: { id: string; name: string }[];
      })
    | null;
  gameTooltip: string;
  effectSummary: string;
  grantedByItems: SkillItemSource[];
  scrollItems: {
    id: string;
    name: string;
    cooldown: number;
    cooldown_category: string;
  }[];
  scrollCastTime: number;
  skillCategories: string[];
  /** Other skills whose effects share this skill's overwrite group. */
  categorySkills: { id: string; name: string; mercenaryAreaBuff: boolean }[];
  familiarSkills: { id: string; name: string; max_level: number }[];
  usedByMonsters: SkillMonster[];
  monsterImagePaths: Record<string, string | null>;
  usedByNpcs: { id: string; name: string }[];
  npcImagePaths: Record<string, string | null>;
  learningRanks: { rank: number; requiredLevel: number; pointCost: number }[];
  usedByPets: SkillPet[];
  appliedByTraps: SkillTrapUsage[];
  /** The hazards that apply the skill without a resist roll, or null when anything else applies it too. */
  hazards: SkillHazards | null;
  description: string;
  mechanicsSpec: SkillMechanicsSpec;
  attackPowerExample: AttackPowerExample | null;
  visualAsset: EntityVisualAsset | null;
}

// Source: server-scripts/Utils.cs:PrettySeconds — tooltip durations use days, hours, minutes and tenths of seconds.
function prettySeconds(seconds: number): string {
  const milliseconds = Math.trunc(seconds * 1000);
  const parts = [
    [Math.trunc(milliseconds / 86400000), "d"],
    [Math.trunc(milliseconds / 3600000) % 24, "h"],
    [Math.trunc(milliseconds / 60000) % 60, "m"],
  ]
    .filter(([value]) => Number(value) > 0)
    .map(([value, unit]) => `${formatNumber(Number(value))}${unit}`);
  const remainder = milliseconds % 60000;
  if (remainder > 0) {
    parts.push(
      `${Math.trunc(remainder / 1000)}${remainder % 1000 > 0 ? `.${Math.trunc((remainder % 1000) / 100)}` : ""}s`,
    );
  }
  return parts.join(" ") || "0s";
}

/**
 * Valaark's auto attack and Sundering Maw, which adds 15,000 to Attack Power, show how differently
 * an Attack Power debuff cuts a hit that adds little and one that adds a lot.
 */
function loadAttackPowerExample(): AttackPowerExample {
  const monster = queryOne<{ id: string; name: string; damage: number }>(
    `SELECT m.id, m.name, c.damage FROM monsters m
     JOIN monster_encounters c ON c.monster_id = m.id WHERE m.id = 'valaark'`,
  );
  if (!monster) throw new Error("Valaark is missing from the database");
  // Source: server-scripts/MonsterSkills.cs:OnStartServer — monsters cast at rank 1 when learnDefault, otherwise rank 0.
  const hits = query<{
    id: string;
    name: string;
    damage: string;
    runtime_level: number;
    skill_index: number;
  }>(
    `SELECT s.id, s.name, s.damage, ms.runtime_level, ms.skill_index
     FROM monster_skills ms JOIN skills s ON s.id = ms.skill_id
     WHERE ms.monster_id = ? AND (ms.skill_index = 0 OR s.id = 'sundering_maw')
     ORDER BY ms.skill_index`,
    [monster.id],
  ).map((row) => ({
    skillId: row.id,
    name: row.name,
    added: linearAt(
      requireLinearValue(row.damage, `${row.id} damage`),
      row.runtime_level,
    ),
    defaultAttack: row.skill_index === 0,
  }));
  if (hits.length !== 2)
    throw new Error("Valaark's default attack or Sundering Maw is missing");
  return {
    monster: {
      id: monster.id,
      name: monster.name,
      attackPower: monster.damage,
    },
    hits,
  };
}

// Source: server-scripts/DangerousGround.cs:ActivateDangerousGround; ZoneTrigger.cs:ActiveEnviromentHazard; Skills.cs:TryAddOrRefreshBuff — dangerous ground and zone hazards add the debuff directly, and none of the three rolls a resist.
// Source: server-scripts/Trap.cs:OnTriggerEnter2D; WallTrap.cs:ActivateTrap,GetResistChance — disarmable traps and wall traps roll the matching resist first.
/** The dangerous ground and the zones that apply a skill, or null when none does. */
function loadHazards(skillId: string): SkillHazards | null {
  const ground = query<{
    affects: SkillHazards["ground"][number]["affects"];
    other_id: string | null;
    other_name: string | null;
  }>(
    `SELECT DISTINCT
       CASE WHEN t.companion_effect_skill_id IS NULL THEN 'everyone'
         WHEN t.effect_skill_id = ? THEN 'player' ELSE 'companions' END AS affects,
       other.id AS other_id, other.name AS other_name
     FROM traps t
     LEFT JOIN skills other ON other.id = CASE WHEN t.effect_skill_id = ?
       THEN t.companion_effect_skill_id ELSE t.effect_skill_id END
     WHERE t.type = 'dangerous_ground'
       AND ? IN (t.effect_skill_id, t.companion_effect_skill_id)
     ORDER BY affects, other_name`,
    [skillId, skillId, skillId],
  ).map(({ affects, other_id, other_name }) => ({
    affects,
    other:
      other_id !== null && other_name !== null
        ? { id: other_id, name: other_name }
        : null,
  }));
  const zones = query<SkillHazards["zones"][number]>(
    `SELECT DISTINCT z.id, z.name, zt.hazard_threshold AS threshold
     FROM zone_triggers zt JOIN zones z ON z.zone_id = zt.zone_id
     WHERE zt.environment_hazard_skill_id = ?
     ORDER BY z.name, threshold`,
    [skillId],
  );
  return ground.length + zones.length > 0 ? { ground, zones } : null;
}

function roundTooltipInteger(value: number): number {
  const lower = Math.floor(value);
  return value - lower === 0.5
    ? lower % 2 === 0
      ? lower
      : lower + 1
    : Math.round(value);
}

const tooltipPercentFields: Readonly<Record<string, true>> = {
  damage_percent: true,
  lifetap_percent: true,
  knockback_chance: true,
  stun_chance: true,
  fear_chance: true,
  health_cost_percent: true,
  mana_restored_percent: true,
  healing_percent: true,
  charmed_damage_percent: true,
  lifetap_healing_percent_bonus: true,
  damage_over_time_execute_bonus: true,
};
const tooltipTokenDependencies: Readonly<Record<string, string>> = {
  MANACOSTS: "MANACOST",
  ENERGYCOSTS: "ENERGYCOST",
  FEARRESISTBONUS: "FEARRESISTCHANCEBONUS",
  COOLDOWNREDUCTION: "COOLDOWNREDUCTIONPERCENT",
  LIFETAPHEALINGBONUS: "LIFETAPHEALINGPERCENTBONUS",
  DOTEXECUTEBONUS: "DAMAGEOVERTIMEEXECUTEBONUS",
  CADENCEDAMAGE: "DAMAGE",
  CADENCEHEAL: "HEALSHEALTH",
};

// Source: server-scripts/PaladinAuraSkill.cs:Format; PaladinDevotionSkill.cs:Format,FormatDevotion; PaladinSacrificeSkill.cs:Format; PaladinPartySkill.cs:Format; PaladinAegisSkill.cs:FormatWard; PaladinAfterglowSkill.cs:Format; ScriptableSkill.cs:LocalizedToolTip; Buff.cs:ToolTip — the values of the Paladin tooltip tokens at rank 1, with the color the game uses for a Conviction line outside the skill window.
function paladinTooltipValues(skill: SkillDetailView): Record<string, string> {
  const values: Record<string, string> = {
    CONVICTIONCOST: formatNumber(skill.conviction_cost),
    CONVICTIONCOLOR: "#85D6FF",
    MAXCONVICTION: formatNumber(MAX_CONVICTION),
    EMPOWERDURATION: formatNumber(skill.paladin_aura_empower_duration),
  };
  if (skill.paladin_aura_kind && skill.paladin_aura_strength) {
    values.AURA = `${formatNumber(skill.paladin_aura_strength.base_value)}${AURA_LABELS[skill.paladin_aura_kind].unit}`;
  }
  if (skill.paladin_sacrifice_share) {
    values.SHARE = formatNumber(skill.paladin_sacrifice_share.base_value);
  }
  const devotion = skill.paladin_devotion_bonus;
  const bonus =
    devotion && skill.id === "kindled_mercy"
      ? kindledMercySeconds(devotion)
      : (devotion ??
        skill.paladin_beacon_healing_percent ??
        skill.paladin_guardian_reduction ??
        skill.paladin_party_reduction);
  if (bonus) values.PALADINBONUS = formatNumber(bonus.base_value);
  if (devotion) {
    values.RESONANCE = formatNumber(resonanceSeconds(devotion).base_value);
  }
  if (skill.paladin_party_empowered_duration > 0) {
    values.EMPOWEREDTIME = prettySeconds(
      skill.paladin_party_empowered_duration,
    );
  }
  // The template shows both Wards without the reader's Wisdom, which would make them equal, so the strengthened one names its share.
  if (skill.paladin_empowered_ward_per_wisdom > 0) {
    values.EMPOWEREDWARD = `${formatNumber(skill.ward_bonus?.base_value ?? 0)} + ${formatNumber(skill.paladin_empowered_ward_per_wisdom)} per Wisdom`;
  }
  if (skill.paladin_afterglow_reduction > 0) {
    values.REDUCTION = formatNumber(skill.paladin_afterglow_reduction);
    values.HITLIMIT = `${formatNumber(skill.paladin_afterglow_hit_limit)} + ${formatNumber(skill.paladin_afterglow_hit_limit_per_wisdom)} per Wisdom`;
  }
  return values;
}

// Source: server-scripts/ScriptableSkill.cs:ToolTip — name, level, costs, range, cast time and cooldown use the selected skill level.
// Source: server-scripts/DamageSkill.cs:ToolTip — damage and aggro use base values plus player-specific bonuses, while crowd control uses the skill level.
// Source: server-scripts/BonusSkill.cs:ToolTip — bonus tokens use signed attributes and absolute stat magnitudes.
// Source: server-scripts/BuffSkill.cs:ReplaceCharismaScaledToolTipValues — Charisma-scaled buff tooltips include player-specific bonuses.
// Source: server-scripts/PassiveSkill.cs:ToolTip — passive percentage tokens use percentage points.
// Source: server-scripts/NecromancerBloodPactSkill.cs:ReplaceValues — health and mana percentages take their percent sign from the template.
// Source: server-scripts/NecromancerDeathBloomSkill.cs:FormatPercent,ReplaceValues — health and healing percentage tokens supply their own percent sign.
export function _fillSkillTooltip(skill: SkillDetailView): string {
  const template = skill.tooltip_template ?? "";
  if (!template) return "";
  // Only format the values this template displays, including native token aliases.
  const tokens = new Set<string>();
  for (const match of template.matchAll(/\{([A-Z0-9_]+)\}/g))
    tokens.add(match[1]);
  for (const token of tokens) {
    const dependency = tooltipTokenDependencies[token];
    if (dependency) tokens.add(dependency);
  }
  const values: Record<string, string> = {
    // Source: server-scripts/TargetProjectileSkill.cs:FormatAmmunition — without a readied arrow the tooltip defaults to physical damage.
    ARROWDAMAGE: "physical damage",
    READIEDARROW: "",
    ARMORPENETRATION: formatNumber(100 * (skill.armor_penetration ?? 0)),
    NAME: skill.name,
    LEVEL: "1",
    PETLEVEL: "1",
  };
  for (const [field, value] of Object.entries(skill)) {
    const token = field.replaceAll("_", "").toUpperCase();
    if (!tokens.has(token)) continue;
    if (value === null) {
      // A rank-scaled value that is zero at every rank is stored as null, and the game prints its 0.
      values[token] = "0";
    } else if (isLinearValue(value)) {
      let number = value.base_value;
      if (field === "energy_cost")
        number = rageCost(number, skill.energy_cost_reduction);
      if (tooltipPercentFields[field]) number *= 100;
      if (
        [
          "damage_percent",
          "lifetap_percent",
          "knockback_chance",
          "stun_chance",
          "fear_chance",
        ].includes(field)
      ) {
        number = roundTooltipInteger(number);
      }
      if (field === "aggro") number = Math.abs(number);
      if (
        field.endsWith("_bonus") &&
        ![
          "strength_bonus",
          "dexterity_bonus",
          "charisma_bonus",
          "constitution_bonus",
          "intelligence_bonus",
          "wisdom_bonus",
        ].includes(field)
      ) {
        number = Math.abs(number);
      }
      const mapped = skillStatFields.get(field);
      values[token] = mapped
        ? formatStatField(mapped, number).replace("%", "")
        : formatNumber(number, {
            decimals: 2,
          });
    }
  }
  Object.assign(values, {
    MANACOSTS: values.MANACOST,
    ENERGYCOSTS: values.ENERGYCOST,
    COOLDOWN: prettySeconds(skill.cooldown?.base_value ?? 0),
    BUFFTIME: prettySeconds(skill.duration_base),
    FEARRESISTBONUS: values.FEARRESISTCHANCEBONUS,
    FEARRESISTBONUSCAP: formatStat(
      "fear_resist",
      skill.fear_resist_chance_bonus_cap,
    ).replace("%", ""),
    COOLDOWNREDUCTION: values.COOLDOWNREDUCTIONPERCENT,
    LIFETAPHEALINGBONUS: values.LIFETAPHEALINGPERCENTBONUS,
    DOTEXECUTEBONUS: values.DAMAGEOVERTIMEEXECUTEBONUS,
    BARDSONGDURATIONBONUS: formatNumber(
      skill.bard_song_duration_bonus_per_level * 100,
      { decimals: 2 },
    ),
    FOODANDDRINKBUFFDURATIONBONUS: formatNumber(
      skill.food_and_drink_buff_duration_bonus_per_level * 100,
      { decimals: 2 },
    ),
    CADENCEDAMAGE: values.DAMAGE,
    CADENCEHEAL: values.HEALSHEALTH,
    // Source: server-scripts/BuffSkill.cs:ReplaceWildStrikeToolTip — the token holds the auto attack's bonus at the skill's rank in percent.
    WILDSTRIKEDAMAGEBONUS: formatNumber(WILD_STRIKE_SHARE_PER_RANK * 100),
    // Source: server-scripts/BardVirtuositySkill.cs:ToolTip — the bonus per extra song in percent, with at most two decimals.
    DAMAGEPERCENTPERSONG: formatNumber(
      skill.additional_damage_percent_per_song * 100,
      { decimals: 2 },
    ),
    // Source: server-scripts/ChanneledTargetDamageSkill.cs:ToolTip — the token holds channelPulses.
    CHANNELPULSES: formatNumber(skill.channel_pulses),
  });
  Object.assign(values, paladinTooltipValues(skill));
  // Source: server-scripts/ChanneledTargetDamageSkill.cs:ChannelDamage,ChannelDamageToolTip — channel damage includes the damage multiplier before player bonuses.
  if (skill.damage) {
    const multiplier = skill.damage_percent?.base_value ?? 0;
    values.CHANNELDAMAGE = formatNumber(
      roundTooltipInteger(
        skill.damage.base_value * (multiplier > 0 ? multiplier : 1),
      ),
      { decimals: 2 },
    );
  }
  // Source: server-scripts/DamageSkill.cs:ToolTip — a base attack needs the caster's weapon and bonuses. Keep the rest of the line, including penetration and Rage.
  if (skill.base_skill) values.DAMAGE = "weapon-dependent";
  const castTime = skill.cast_time?.base_value ?? 0;
  const castText =
    castTime <= 0.001 ? "Instant cast" : `${prettySeconds(castTime)} cast`;
  let text = template
    .replaceAll("{CASTTIME} cast", castText)
    .replaceAll("{CASTTIME}", castText);
  // Source: server-scripts/ScriptableSkill.cs:AlignCastRangeWithResourceCost — resource-cost tooltips pad the range token.
  if (/\{(?:MANACOSTS|ENERGYCOSTS)\}/.test(text)) {
    text = text.replace(/(\S)(\{CASTRANGE\})/g, "$1 $2");
  }
  // Death Bloom supplies its own percent sign. Other percent tokens take it from the template.
  if (skill.is_necromancer_death_bloom) {
    values.HEALTHCOSTPERCENT += "%";
    values.HEALINGPERCENT += "%";
  }
  return text.replace(/\{([^{}]+)\}/g, (token, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Skill ${skill.id}: no value for tooltip token ${token}`);
    }
    return value;
  });
}

export const load: PageServerLoad = async ({
  params,
}): Promise<SkillDetailPageData> => {
  const skillRaw = queryOne<Record<string, unknown>>(
    `SELECT ${SKILL_DETAIL_COLUMNS}
    FROM skills s
    ${SKILL_DETAIL_JOINS}
    WHERE s.id = ?`,
    [params.id],
  );

  if (!skillRaw) {
    throw error(404, `Skill not found: ${params.id}`);
  }

  const visualAsset = queryOne<EntityVisualAsset>(
    `SELECT public_path, width, height, source_field, source_type
     FROM visual_assets
     WHERE domain = 'skill' AND entity_id = ? AND kind = 'icon'`,
    [params.id],
  );

  const casters = skillCastersFromRow(skillRaw);
  const detail = skillDetailFromRow(skillRaw);
  const playerClasses = detail.player_classes;

  // Parse granted_by_items and fetch item names
  const grantedByItemsRaw: Array<{
    item_id: string;
    type: string;
    probability?: number;
  }> = skillRaw.granted_by_items
    ? JSON.parse(skillRaw.granted_by_items as string)
    : [];

  let grantedByItems: SkillItemSource[] = [];
  if (grantedByItemsRaw.length > 0) {
    const itemIds = grantedByItemsRaw.map((i) => i.item_id);
    const placeholders = itemIds.map(() => "?").join(",");
    const itemRows = new Map(
      query<{
        id: string;
        name: string;
        quality: number;
        tooltip_html: string | null;
        icon_path: string | null;
        weapon_proc_on_spell_cast: number;
        weapon_proc_on_direct_heal: number;
      }>(
        `SELECT i.id, i.name, i.quality, i.tooltip_html, va.public_path AS icon_path,
           i.weapon_proc_on_spell_cast, i.weapon_proc_on_direct_heal
         FROM items i
         LEFT JOIN visual_assets va
           ON va.domain = 'item' AND va.entity_id = i.id AND va.kind = 'icon'
         WHERE i.id IN (${placeholders})`,
        itemIds,
      ).map((i) => [i.id, i]),
    );
    grantedByItems = grantedByItemsRaw.map((item) => {
      const row = itemRows.get(item.item_id);
      return {
        item_id: item.item_id,
        item_name: row?.name || item.item_id,
        quality: row?.quality ?? null,
        tooltip_html: row?.tooltip_html ?? null,
        icon_path: row?.icon_path ?? null,
        type: item.type,
        probability: item.probability,
        // Source: server-scripts/Skills.cs:TrySpellCastWeaponProc — a spell-cast weapon rolls after damaging spells, or after direct heals when it is also flagged for them.
        trigger:
          item.type !== "weapon_proc"
            ? undefined
            : !row?.weapon_proc_on_spell_cast
              ? "hit"
              : row.weapon_proc_on_direct_heal
                ? "heal"
                : "spell",
      };
    });
  }
  // Source: server-scripts/UsableItem.cs:Use — scroll casts use the granting item's cooldown and category, not the skill cooldown.
  const scrollItemIds = grantedByItems
    .filter((item) => item.type === "scroll")
    .map((item) => item.item_id);
  const scrollItems =
    scrollItemIds.length === 0
      ? []
      : query<
          SkillDetailPageData["scrollItems"][number] & {
            scroll_instant_use: number;
          }
        >(
          `SELECT id, name, cooldown, cooldown_category, scroll_instant_use FROM items WHERE id IN (${scrollItemIds.map(() => "?").join(",")}) ORDER BY name`,
          scrollItemIds,
        );
  // Source: server-scripts/PlayerInventory.cs:StartScrollCast — only instant-use scrolls bypass the 1-second cast.
  const scrollCastTime =
    scrollItems.length > 0 &&
    scrollItems.every((item) => item.scroll_instant_use)
      ? 0
      : 1;
  const categoryPositions = playerClasses.length
    ? query<{
        class_id: string;
        class_skill_position: number;
        last_tier_position: number | null;
      }>(
        `SELECT membership.value AS class_id,
          json_extract(?, '$.' || membership.value) AS class_skill_position,
          MAX(CASE WHEN s.tier > 0 AND NOT s.is_veteran
            THEN coalesce(json_extract(s.class_skill_positions, '$.' || membership.value), 0)
          END) AS last_tier_position
        FROM skills s JOIN json_each(s.player_classes) membership
        WHERE membership.value IN (${playerClasses.map(() => "?").join(",")})
        GROUP BY membership.value`,
        [skillRaw.class_skill_positions as string, ...playerClasses],
      )
    : [];
  const positionsByClass = new Map(
    categoryPositions.map((position) => [position.class_id, position]),
  );
  const skillCategories = [
    ...new Set(
      playerClasses.map((classId) => {
        const position = positionsByClass.get(classId);
        if (!position)
          throw new Error(
            `Missing skill category position for ${params.id} in ${classId}`,
          );
        return getSkillCategoryKey(
          {
            base_skill: detail.base_skill,
            is_veteran: detail.is_veteran,
            tier: detail.tier,
            class_skill_position: position.class_skill_position,
          },
          position.last_tier_position ?? -Infinity,
        );
      }),
    ),
  ];
  // Source: server-scripts/SummonSkill.cs:Apply; server-scripts/PetSkills.cs:RefreshSkillLevels — summon rank sets familiar level and each skill rank, capped by that skill's maximum.
  const familiarSkills = skillRaw.is_familiar
    ? query<SkillDetailPageData["familiarSkills"][number]>(
        `SELECT s.id, s.name, s.max_level FROM skills s
     JOIN pet_skills ps ON ps.skill_id = s.id
     WHERE ps.pet_id = ? ORDER BY s.name`,
        [skillRaw.pet_id as string],
      )
    : [];

  const skill: SkillDetailView = {
    ...detail,
    // Source: server-scripts/TargetDebuffSkill.cs:Apply; AreaDebuffSkill.cs:Apply — a dispel tests each TargetBuffSkill or AreaBuffSkill buff on a monster against its probIgnoreCleanse.
    ...(skillRaw.is_dispel
      ? {
          monster_buffs_with_cleanse_resist: query<{
            id: string;
            name: string;
            prob_ignore_cleanse: number;
          }>(
            `SELECT DISTINCT s.id, s.name, s.prob_ignore_cleanse
             FROM skills s JOIN monster_skills ms ON ms.skill_id = s.id
             WHERE s.skill_type IN ('target_buff', 'area_buff')
               AND s.is_cleanse = 0 AND s.prob_ignore_cleanse > 0
             ORDER BY s.prob_ignore_cleanse DESC, s.name`,
          ),
        }
      : {}),
  };

  // Get monsters that use this skill
  const usedByMonsters = query<Stored<SkillMonster>>(
    `SELECT DISTINCT
      m.id, m.name, m.level_min, m.level_max,
      m.is_boss, m.is_elite, m.is_fabled
    FROM monster_skills ms
    JOIN monsters m ON m.id = ms.monster_id
    WHERE ms.skill_id = ?
    ORDER BY m.is_boss DESC, m.is_elite DESC, m.level_min DESC, m.name`,
    [params.id],
  ).map((row) => ({
    ...row,
    is_boss: Boolean(row.is_boss),
    is_elite: Boolean(row.is_elite),
    is_fabled: Boolean(row.is_fabled),
  }));
  const usedByNpcs = query<{ id: string; name: string }>(
    `SELECT DISTINCT n.id, n.name FROM npc_skills ns
     JOIN npcs n ON n.id = ns.npc_id
     WHERE ns.skill_id = ? ORDER BY n.name, n.id`,
    [params.id],
  );
  const learningRanks = learningRanksFor(skillRaw, skill);
  if (learningRanks.length > 0) {
    skill.level_required = learningRanks[0].requiredLevel;
    skill.required_skill_points = learningRanks[0].pointCost;
  }

  // Get pets/mercenaries that use this skill. A familiar takes its rank from the skill that
  // summons it.
  const usedByPets = query<Stored<SkillPet>>(
    `SELECT DISTINCT p.id, p.name, p.is_mercenary, p.is_familiar, p.type_monster, ps.skill_index,
      summon.id AS summon_skill_id, summon.name AS summon_skill_name
    FROM pet_skills ps
    JOIN pets p ON p.id = ps.pet_id
    LEFT JOIN skills summon ON p.is_familiar = 1 AND summon.pet_id = p.id
    WHERE ps.skill_id = ?
    ORDER BY p.name`,
    [params.id],
  ).map((row) => ({
    ...row,
    is_mercenary: Boolean(row.is_mercenary),
    is_familiar: Boolean(row.is_familiar),
  }));

  const appliedByTraps = query<SkillTrapUsage>(
    `SELECT
      t.type,
      z.id as zone_id,
      z.name as zone_name,
      COUNT(*) as trap_count
    FROM traps t
    JOIN zones z ON z.id = t.zone_id
    WHERE ? IN (t.effect_skill_id, t.companion_effect_skill_id)
    GROUP BY t.type, z.id, z.name
    ORDER BY z.name, t.type`,
    [params.id],
  );

  const season =
    query<{ id: Season }>("SELECT id FROM seasons WHERE buff_skill_id = ?", [
      params.id,
    ])[0]?.id ?? null;
  const grantingVirtue =
    loadVirtues().find((v) => v.blessing_skill_id === params.id) ?? null;
  const virtue = grantingVirtue
    ? {
        ...grantingVirtue,
        rankZeroLabel: loadVirtueRules().rank_zero_label,
        shrineZones: loadShrines()
          .filter((shrine) => shrine.virtue_id === grantingVirtue.id)
          .map((shrine) => ({ id: shrine.zone_id, name: shrine.zone_name })),
      }
    : null;
  // Source: server-scripts/EnviromentSystem.cs:CheckSpecialEvents — the hourly refresh interval is not the duration of the season's XP bonus.
  const effectSummary = formatSkillEffect({
    ...skillEffectInput(skill, casters),
    duration_base: season ? 0 : skill.duration_base,
  });

  // Mercenaries are pets with is_mercenary=1; familiars/companions are the
  // rest. We split because mercenary ownership is most actionable for the
  // player (hire from a Recruiter NPC) and gets routing priority over the
  // pet-summon path.
  const mercenaryUserCount = usedByPets.filter((p) => p.is_mercenary).length;
  const petUserCount = usedByPets.length - mercenaryUserCount;

  // Counts of items that grant or trigger this skill, grouped by source type.
  // The denormalizer assigns one type per item linkage; we just bucket the
  // pre-resolved entries.
  const grantedByCounts = {
    scroll: 0,
    potion_buff: 0,
    food_buff: 0,
    relic_buff: 0,
    weapon_proc: 0,
  };
  for (const g of grantedByItems) {
    if (g.type in grantedByCounts) {
      grantedByCounts[g.type as keyof typeof grantedByCounts] += 1;
    }
  }

  const description = skillDescription({
    name: skill.name,
    season,
    virtue_name: grantingVirtue?.name ?? null,
    skill_type: skill.skill_type,
    tier: skill.tier,
    max_level: skill.max_level,
    level_required: skill.level_required,
    required_skill_points: skill.required_skill_points,
    required_spent_points: skill.required_spent_points,
    player_classes: skill.player_classes,
    is_veteran: skill.is_veteran,
    base_skill: skill.base_skill,
    prerequisite_skill_name: skill.prerequisite_skill_name,
    prerequisite_level: skill.prerequisite_level,
    prerequisite2_skill_name: skill.prerequisite2_skill_name,
    prerequisite2_level: skill.prerequisite2_level,
    mercenary_names: usedByPets
      .filter((pet) => pet.is_mercenary)
      .map((pet) => pet.name),
    pet_names: usedByPets
      .filter((pet) => !pet.is_mercenary)
      .map((pet) => pet.name),
    monster_names: usedByMonsters.map((monster) => monster.name),
    npc_names: usedByNpcs.map((npc) => npc.name),
    npc_count: usedByNpcs.length,
    granting_item_names: grantedByItems.map((item) => item.item_name),
    effect_summary: effectSummary,
    monster_count: usedByMonsters.length,
    mercenary_user_count: mercenaryUserCount,
    pet_user_count: petUserCount,
    granted_by: grantedByCounts,
    is_necromancer_blood_pact: skill.is_necromancer_blood_pact,
    is_necromancer_death_bloom: skill.is_necromancer_death_bloom,
    is_necromancer_reaper_form: skill.is_necromancer_reaper_form,
    is_toggle_stance: skill.is_toggle_stance,
    is_necromancer_pet_buff: skill.is_necromancer_pet_buff,
    channel_pulses: skill.channel_pulses,
    is_familiar: skill.is_familiar,
  });

  return {
    nameContext: nameContexts(getDb(), "skill").get(params.id),
    skill,
    season,
    virtue,
    // Source: server-scripts/Skills.cs:AddOrRefreshBuff — applying a categorized buff expires existing buffs of the same category.
    // Source: server-scripts/AreaBuffSkill.cs:TryApplyBuff — a pet-cast area buff skips a target that already has a different buff of its category.
    categorySkills: skill.buff_category
      ? query<{ id: string; name: string; mercenary_area_buff: number }>(
          `SELECT s.id, s.name,
             (s.skill_type = 'area_buff' AND EXISTS (
               SELECT 1 FROM pet_skills ps JOIN pets p ON p.id = ps.pet_id
               WHERE ps.skill_id = s.id AND p.is_mercenary = 1
             )) AS mercenary_area_buff
           FROM skills s
           WHERE s.buff_category = ? AND s.id != ?
           ORDER BY s.name`,
          [skill.buff_category, skill.id],
        ).map(({ id, name, mercenary_area_buff }) => ({
          id,
          name,
          mercenaryAreaBuff: mercenary_area_buff === 1,
        }))
      : [],
    gameTooltip: _fillSkillTooltip(skill),
    effectSummary,
    grantedByItems,
    scrollItems,
    scrollCastTime,
    skillCategories,
    familiarSkills,
    usedByMonsters,
    monsterImagePaths: getEntityImagePaths(getDb(), "monster", [
      ...usedByMonsters.map((monster) => monster.id),
      ...(skill.skill_type === "summon_monsters" &&
      skill.summoned_monster_id &&
      skill.summoned_monster_name
        ? [skill.summoned_monster_id]
        : []),
    ]),
    usedByNpcs,
    npcImagePaths: getEntityImagePaths(
      getDb(),
      "npc",
      usedByNpcs.map((npc) => npc.id),
    ),
    learningRanks,
    usedByPets,
    appliedByTraps,
    hazards: onlyHazardsApply(skill, casters) ? loadHazards(params.id) : null,
    description,
    visualAsset,
    mechanicsSpec: skillMechanicsSpec(skill, casters),
    attackPowerExample:
      (skill.damage_percent_bonus?.base_value ?? 0) < 0
        ? loadAttackPowerExample()
        : null,
  };
};
