import { getDb } from "#lib/db.server.ts";
import { error } from "@sveltejs/kit";
import type { PageServerLoad, EntryGenerator } from "./$types";
import { altarDescription } from "#lib/server/meta-description.ts";
import { getAchievementsLinkingTo } from "#lib/queries/achievements.server.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import { getEntityImagePaths } from "#lib/server/entity-image-paths.ts";
import { acquisitionQuery, loadAcquisition } from "#lib/server/acquisition.ts";
import { readAltar } from "#lib/queries/altars.ts";
import type { AltarDetailPageData } from "#lib/types/altars.ts";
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

  const data = await readAltar(
    acquisitionQuery(db),
    (request) => loadAcquisition(db, request),
    params.id,
  );
  if (!data) error(404, `Altar not found: ${params.id}`);
  const { altar, bosses, waves, rewards, maxLevel } = data;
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
    maxLevel,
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
