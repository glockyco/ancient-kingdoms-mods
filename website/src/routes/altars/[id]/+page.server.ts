import { getDb } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import type { PageServerLoad, EntryGenerator } from "./$types";
import { altarDescription } from "#lib/server/meta-description.ts";
import { getAchievementsLinkingTo } from "#lib/queries/achievements.server.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import { distinctSubzoneName } from "#lib/utils/format.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import { contextualMonsterDrops } from "#lib/queries/monster-drops.ts";
import type {
  AltarDetailPageData,
  AltarInfo,
  AltarWave,
  AltarReward,
  AltarBoss,
  AltarBossDrop,
} from "#lib/types/altars.ts";

export const prerender = true;

export const entries: EntryGenerator = () => {
  const db = getDb();
  const altars = db.prepare("SELECT id FROM altars").all() as Array<{
    id: string;
  }>;

  return altars.map((altar) => ({ id: altar.id }));
};

export const load: PageServerLoad = async ({
  params,
}): Promise<
  AltarDetailPageData & {
    monsterImagePaths: Record<string, string | null>;
  }
> => {
  const db = getDb();

  const altarRaw = db
    .prepare(
      `
      SELECT
        a.*,
        z.name as zone_name,
        zt.name as sub_zone_name
      FROM altars a
      JOIN zones z ON z.id = a.zone_id
      LEFT JOIN zone_triggers zt ON zt.id = a.sub_zone_id
      WHERE a.id = ?
    `,
    )
    .get(params.id) as Record<string, unknown> | undefined;

  if (!altarRaw) {
    throw error(404, `Altar not found: ${params.id}`);
  }

  // Parse waves JSON
  const waves: AltarWave[] = altarRaw.waves
    ? JSON.parse(altarRaw.waves as string)
    : [];

  const acquisition = await loadAcquisition(db, {
    kind: "providers",
    providers: [{ kind: "altars", id: params.id }],
  });
  const methods = [...acquisition.methodViews.values()].filter(
    (method) =>
      (method.kind !== "kill" || method.ruleId !== "lootless") &&
      (method.providers.some(
        (provider) =>
          provider.ref.kind === "altars" && provider.ref.id === params.id,
      ) ||
        method.detail.altar_id === params.id),
  );

  // Get activation item tooltip
  let activationItemTooltipHtml: string | null = null;
  let activationItemQuality: number | null = null;
  if (altarRaw.required_activation_item_id) {
    const itemInfo = db
      .prepare("SELECT tooltip_html, quality FROM items WHERE id = ?")
      .get(altarRaw.required_activation_item_id) as
      | {
          tooltip_html: string | null;
          quality: number;
        }
      | undefined;
    activationItemTooltipHtml = itemInfo?.tooltip_html ?? null;
    activationItemQuality = itemInfo?.quality ?? null;
  }

  // Build rewards array with tooltip lookups (for forgotten altars)
  const rewards: AltarReward[] = [];
  const rewardTiers = ["common", "magic", "epic", "legendary"] as const;

  // Extract boss monster IDs from final wave for drop rate lookup
  const bossMonsterDrops: Map<string, number> = new Map();
  const bosses: AltarBoss[] = [];

  if (waves.length > 0) {
    const finalWave = waves[waves.length - 1];
    // Include both bosses and elites - forgotten altars use elites as final wave bosses
    const bossIds = [
      ...new Set(
        finalWave.monsters
          .filter((m) => m.is_boss || m.is_fabled || m.is_elite)
          .map((m) => m.monster_id),
      ),
    ];

    for (const monsterId of bossIds) {
      // Get monster info including combat stats
      const monsterInfo = db
        .prepare(
          "SELECT name, health, damage, magic_damage FROM monsters WHERE id = ?",
        )
        .get(monsterId) as
        | {
            name: string;
            health: number;
            damage: number;
            magic_damage: number;
          }
        | undefined;

      const dropsRaw = await contextualMonsterDrops(
        acquisitionQuery(db),
        methods.filter(
          (method) =>
            method.kind === "kill" &&
            method.detail.monster_id === monsterId &&
            method.detail.altar_id === params.id,
        ),
        acquisition,
      );
      const bossDrops: AltarBossDrop[] = [
        ...new Map(
          dropsRaw
            // The altar page lists no boss drops, only their icons.
            .filter(
              (drop) =>
                !drop.redacted &&
                !rewardTiers.some(
                  (tier) => altarRaw[`reward_${tier}_id`] === drop.item_id,
                ),
            )
            .map((drop) => [
              drop.item_id,
              {
                itemId: drop.item_id,
                itemName: drop.item_name,
                rate: drop.rate,
                quantity: 1,
                tooltipHtml: drop.tooltip_html,
              },
            ]),
        ).values(),
      ];
      for (const drop of dropsRaw) {
        if (drop.rate !== null) {
          const existing = bossMonsterDrops.get(drop.item_id);
          if (existing === undefined || drop.rate > existing)
            bossMonsterDrops.set(drop.item_id, drop.rate);
        }
      }

      if (monsterInfo) {
        bosses.push({
          monsterId,
          monsterName: monsterInfo.name,
          level: finalWave.monsters.find((m) => m.monster_id === monsterId)!
            .base_level,
          health: monsterInfo.health,
          damage: monsterInfo.damage,
          magicDamage: monsterInfo.magic_damage,
          drops: bossDrops,
        });
      }
    }
  }

  for (const tier of rewardTiers) {
    const itemId = altarRaw[`reward_${tier}_id`] as string | null;
    const itemName = altarRaw[`reward_${tier}_name`] as string | null;

    if (itemId && itemName) {
      const itemInfo = db
        .prepare("SELECT quality, tooltip_html FROM items WHERE id = ?")
        .get(itemId) as
        { quality: number; tooltip_html: string | null } | undefined;

      const dropRate = bossMonsterDrops.get(itemId) ?? null;

      rewards.push({
        tier,
        itemId,
        itemName,
        quality: itemInfo?.quality ?? 0,
        tooltipHtml: itemInfo?.tooltip_html ?? null,
        dropRate,
      });
    }
  }

  const progression = db
    .prepare("SELECT max_level FROM progression_rules WHERE id = 1")
    .get() as { max_level: number } | undefined;
  if (!progression) throw new Error("Missing progression_rules.max_level");

  const altar: AltarInfo = {
    id: altarRaw.id as string,
    magic_reward_threshold: altarRaw.magic_reward_threshold as number | null,
    epic_reward_threshold: altarRaw.epic_reward_threshold as number | null,
    legendary_reward_threshold: altarRaw.legendary_reward_threshold as
      number | null,
    name: altarRaw.name as string,
    type: altarRaw.type as string,
    zoneId: altarRaw.zone_id as string,
    zoneName: altarRaw.zone_name as string,
    subZoneId: altarRaw.sub_zone_id as string | null,
    subZoneName:
      distinctSubzoneName(
        altarRaw.zone_name as string,
        altarRaw.sub_zone_name as string | null,
      ) ?? null,
    positionX: altarRaw.position_x as number,
    positionY: altarRaw.position_y as number,
    positionZ: altarRaw.position_z as number,
    minLevelRequired: altarRaw.min_level_required as number,
    requiredActivationItemId: altarRaw.required_activation_item_id as
      string | null,
    requiredActivationItemName: altarRaw.required_activation_item_name as
      string | null,
    activationItemTooltipHtml,
    activationItemQuality,
    initEventMessage: altarRaw.init_event_message as string | null,
    radiusEvent: altarRaw.radius_event as number,
    usesVeteranScaling: Boolean(altarRaw.uses_veteran_scaling),
    totalWaves: altarRaw.total_waves as number,
    estimatedDurationSeconds: altarRaw.estimated_duration_seconds as number,
  };

  const itemIconPaths = getItemIconPaths(db, [
    ...rewards.flatMap((reward) => (reward.itemId ? [reward.itemId] : [])),
    ...(altar.requiredActivationItemId ? [altar.requiredActivationItemId] : []),
    ...bosses.flatMap((boss) => boss.drops.map((drop) => drop.itemId)),
  ]);

  // Generate meta description
  const rewardCommonName =
    rewards.find((r) => r.tier === "common")?.itemName ?? null;
  const rewardLegendaryName =
    rewards.find((r) => r.tier === "legendary")?.itemName ?? null;

  const description = altarDescription({
    name: altar.name,
    type: altar.type,
    zone_name: altar.zoneName,
    min_level_required: altar.minLevelRequired,
    total_waves: altar.totalWaves,
    required_activation_item_name: altar.requiredActivationItemName,
    uses_veteran_scaling: altar.usesVeteranScaling,
    reward_common_name: rewardCommonName,
    reward_legendary_name: rewardLegendaryName,
    final_boss_name: bosses.map((boss) => boss.monsterName).join(" and "),
    reward_chance:
      rewards.find((reward) => reward.tier === "common")?.dropRate ?? undefined,
  });

  return {
    altar,
    // Restored Altar counts Forgotten Altar events only, and its relationship points at the altar list.
    achievements:
      altar.type === "forgotten" ? getAchievementsLinkingTo("/altars") : [],
    maxLevel: progression.max_level,
    description,
    rewards,
    itemIconPaths,
    monsterImagePaths: getEntityImagePaths(
      db,
      "monster",
      waves.flatMap((wave) =>
        wave.monsters.map((monster) => monster.monster_id),
      ),
    ),
    waves,
    bosses,
  };
};
