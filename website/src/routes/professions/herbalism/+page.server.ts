import { withLocations } from "#lib/server/list-locations.ts";
import { getDb } from "#lib/db.server.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

interface HerbalismResource {
  id: string;
  name: string;
  level: number;
  tool_required_id: string | null;
  tool_required_name: string | null;
}

interface TierCount {
  tier: number;
  count: number;
}

interface TierXp {
  tier: number;
  xp: number;
}

interface HerbalismPageData {
  profession: {
    id: string;
    name: string;
    description: string;
    category: string;
    max_level: number;
    achievement_id: string;
    achievement_name: string;
  };
  resources: (HerbalismResource & { hasMap: boolean })[];
  resourceCounts: TierCount[];
  xpByTier: TierXp[];
}

export const load: PageServerLoad = (): HerbalismPageData => {
  const db = getDb();

  const profession = db
    .prepare(
      `
    SELECT
      id,
      name,
      description,
      category,
      max_level,
      achievement_id,
      (SELECT name FROM achievements WHERE id = achievement_id) AS achievement_name
    FROM professions
    WHERE id = 'herbalism'
  `,
    )
    .get() as HerbalismPageData["profession"];

  const resources = db
    .prepare(
      `
    SELECT
      gr.id,
      gr.name,
      gr.level,
      gr.tool_required_id,
      i.name as tool_required_name
    FROM gathering_resources gr
    LEFT JOIN items i ON i.id = gr.tool_required_id
    WHERE gr.is_plant = 1
    ORDER BY gr.level, gr.name
  `,
    )
    .all() as HerbalismResource[];

  // Get resource counts per tier
  const resourceCounts = db
    .prepare(
      `
    SELECT level as tier, COUNT(*) as count
    FROM gathering_resources
    WHERE is_plant = 1
    GROUP BY level
    ORDER BY level
  `,
    )
    .all() as TierCount[];

  // Get XP per tier (gathering_exp is the same for all resources at the same level)
  const xpByTier = db
    .prepare(
      `
    SELECT level as tier, MAX(gathering_exp) as xp
    FROM gathering_resources
    WHERE is_plant = 1
    GROUP BY level
    ORDER BY level
  `,
    )
    .all() as TierXp[];

  return {
    profession,
    resources: withLocations(db, "resource", resources),
    resourceCounts,
    xpByTier,
  };
};
