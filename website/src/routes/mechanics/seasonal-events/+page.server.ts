import type { PageServerLoad } from "./$types";
import { getDb } from "#lib/db.server.ts";
import { getItemIconPaths } from "#lib/server/item-icon-paths.ts";
import {
  getEntityImagePaths,
  getItemLinkData,
} from "#lib/server/entity-image-paths.ts";
import { getSeasonalEvents } from "#lib/queries/seasonal-events.server.ts";
import { skillEffectInputs } from "#lib/skills/skillEffects.server.ts";
import { formatSkillEffect } from "#lib/utils/formatSkillEffect.ts";

export const prerender = true;

export const load = (async () => {
  const db = getDb();
  const data = await getSeasonalEvents(db);
  const objectiveItemIds: string[] = [];
  const objectiveMonsterIds: string[] = [];
  const quests = data.quests.map(({ objective, ...quest }) => {
    if ("text" in objective) return { ...quest, objective };
    const itemPrefix = "/items/";
    if (objective.href.startsWith(itemPrefix)) {
      const entityId = objective.href.slice(itemPrefix.length);
      objectiveItemIds.push(entityId);
      return {
        ...quest,
        objective: { ...objective, entityId, domain: "item" as const },
      };
    }
    const entityId = objective.href.slice("/monsters/".length);
    objectiveMonsterIds.push(entityId);
    return {
      ...quest,
      objective: { ...objective, entityId, domain: "monster" as const },
    };
  });
  const treats = Object.values(data.items).filter((item) => item.food_buff_id);
  const effects = skillEffectInputs(
    treats.map((item) => ({
      id: item.food_buff_id!,
      runtimeLevel: item.food_buff_level,
    })),
  );
  treats.forEach((item, index) => {
    item.effect = formatSkillEffect(effects[index]);
  });
  return {
    ...data,
    quests,
    itemIconPaths: getItemIconPaths(db, Object.keys(data.items)),
    objectiveItemLinks: getItemLinkData(db, objectiveItemIds),
    objectiveMonsterImages: getEntityImagePaths(
      db,
      "monster",
      objectiveMonsterIds,
    ),
    completerImages: getEntityImagePaths(
      db,
      "npc",
      quests.map((quest) => quest.completer_id),
    ),
  };
}) satisfies PageServerLoad;
