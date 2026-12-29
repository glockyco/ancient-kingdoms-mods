import { formatNumber } from "./format";
import { FACTION_VENDOR_REPUTATION } from "./reputation";
type Row = Record<string, unknown>;
// Source: server-scripts/Npc.cs:InteractNpc — opening a faction shop has its own gate.
export function vendorStanding(npc: Row | undefined, item?: Row) {
  const roles =
    typeof npc?.roles === "string" ? JSON.parse(npc.roles) : npc?.roles;
  const shop = roles?.is_faction_vendor ? FACTION_VENDOR_REPUTATION : 0;
  const threshold = Number(item?.faction_required_to_buy ?? 0);
  return Math.max(shop, threshold);
}
export function vendorAccess(npc: Row | undefined, item?: Row) {
  const points = vendorStanding(npc, item);
  return points && npc?.faction
    ? `Requires ${formatNumber(points)} ${npc.faction} reputation`
    : null;
}
