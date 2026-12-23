export interface DetailTitleContext {
  family?: string | null;
  zone?: string | null;
  source?: string | null;
  className?: string | null;
}

/**
 * Context uses loaded display names, never IDs, coordinates or ordinals. Aim for 60 characters and at
 * most 70. Shorten or drop context to get there, but never cut the name, invent a level or drop the brand.
 */
export function detailTitle(
  name: string,
  context: DetailTitleContext = {},
): string {
  const parts = [
    ...new Set(
      [context.family, context.className, context.source, context.zone]
        .filter((part): part is string => Boolean(part?.trim()))
        .map((part) => part.trim())
        .filter((part) => part.toLowerCase() !== name.toLowerCase()),
    ),
  ];
  return `${name}${parts.length ? ` (${parts.join(", ")})` : ""} - Ancient Kingdoms`;
}

export function recipeTitle(name: string, type: string, ingredient?: string) {
  const kind = /\bRecipe$/iu.test(name) ? type : type + " Recipe";
  const full = detailTitle(name, { family: kind, source: ingredient });
  if (full.length <= 60) return full;
  if (ingredient) return detailTitle(name, { family: ingredient + " Recipe" });
  return full.length > 70 ? detailTitle(name, { family: "Recipe" }) : full;
}

export function skillTitle(name: string, caster?: string) {
  const full = detailTitle(name, { family: "Skill", source: caster });
  return caster && full.length > 70
    ? detailTitle(name, { source: caster })
    : full;
}
