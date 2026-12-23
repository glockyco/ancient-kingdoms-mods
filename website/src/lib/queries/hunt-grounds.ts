import type { AcquisitionModel, MethodView } from "#lib/acquisition/types.ts";

// The loot method distinguishes animals even at the same level in one zone.
// Use an actual member of that group for a placement link, never its template.
export function huntGrounds(model: AcquisitionModel, method: MethodView) {
  const groups = new Map<
    string,
    {
      id: string;
      name: string;
      low: number;
      high: number;
      placement: string | null;
    }
  >();
  for (const { ref, location } of method.providers) {
    if (ref.kind !== "monster_spawns") continue;
    const spawn = model.entities.get("monster_spawns")?.get(ref.id);
    const id = spawn?.zone_id;
    const name =
      typeof id === "string"
        ? model.entities.get("zones")?.get(id)?.name
        : null;
    const level =
      spawn?.level ??
      model.entities.get("monsters")?.get(String(method.detail.monster_id))
        ?.level;
    if (
      typeof id !== "string" ||
      typeof name !== "string" ||
      typeof level !== "number"
    )
      throw new Error("Missing hunt location for " + ref.id);
    const group = groups.get(id) ?? {
      id,
      name,
      low: level,
      high: level,
      placement: null,
    };
    group.low = Math.min(group.low, level);
    group.high = Math.max(group.high, level);
    if (location?.position && (!group.placement || ref.id < group.placement))
      group.placement = ref.id;
    groups.set(id, group);
  }
  if (!groups.size)
    throw new Error("Missing hunt placements for " + method.methodId);
  return [...groups.values()].map((g) => ({
    ...g,
    method: method.methodId,
    monster: String(method.detail.monster_id),
  }));
}
