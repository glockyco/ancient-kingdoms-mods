import type { AltarPopupDetails } from "#lib/queries/popup.ts";
export function altarItemIds(altar: AltarPopupDetails): string[] {
  return [
    ...altar.rewards.map((reward) => reward.itemId),
    ...altar.bossDrops.flatMap((boss) => boss.drops.map((drop) => drop.itemId)),
  ];
}
