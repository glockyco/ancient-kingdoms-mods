import { getDb } from "#lib/db.server.ts";
import { FAQ, type FaqImage } from "#lib/data/faq.ts";
import type { PageServerLoad } from "./$types";

export const prerender = true;

export interface FaqPicture {
  src: string;
  width: number;
  height: number;
}

export const load: PageServerLoad = () => {
  const find = getDb().prepare(
    `SELECT public_path, width, height FROM visual_assets
     WHERE domain = ? AND entity_id = ? AND kind = ?`,
  );
  const pictures: Record<FaqImage, FaqPicture> = {};
  for (const image of FAQ.flatMap((topic) => [
    topic.scene,
    ...topic.entries.map((entry) => entry.image),
  ])) {
    const row = find.get(...image.split("/")) as
      { public_path: string; width: number; height: number } | undefined;
    if (!row) throw new Error(`The FAQ page's image ${image} does not exist`);
    pictures[image] = {
      src: `/${row.public_path}`,
      width: row.width,
      height: row.height,
    };
  }
  return { pictures };
};
