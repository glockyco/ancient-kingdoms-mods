import type { AcquisitionQuery } from "#lib/acquisition/types.ts";

export type Profession = {
  id: string;
  name: string;
  description: string;
  category: string;
  max_level: number;
  tracking_type: string;
  tracking_denominator: number | null;
  achievement_id: string;
  achievement_name: string;
  icon_path: string | null;
  icon_width: number | null;
  icon_height: number | null;
};

const metadata = `
  SELECT p.id, p.name, p.description, p.category, p.max_level,
         p.tracking_type, p.tracking_denominator, p.achievement_id,
         a.name AS achievement_name, v.public_path AS icon_path,
         v.width AS icon_width, v.height AS icon_height
  FROM professions p
  JOIN achievements a ON a.id = p.achievement_id
  LEFT JOIN visual_assets v ON v.domain = 'profession'
       AND v.entity_id = p.id AND v.kind = 'icon'`;

export async function readProfessions(query: AcquisitionQuery) {
  return (await query(
    metadata +
      ` ORDER BY CASE p.category
      WHEN 'crafting' THEN 1 WHEN 'gathering' THEN 2
      WHEN 'combat' THEN 3 WHEN 'exploration' THEN 4 END, p.name`,
    [],
  )) as readonly Profession[];
}

export async function readProfession(query: AcquisitionQuery, id: string) {
  const [profession] = await query(metadata + " WHERE p.id = ?", [id]);
  if (!profession)
    throw new Error(`Missing profession or achievement for ${id}`);
  return profession as Profession;
}
