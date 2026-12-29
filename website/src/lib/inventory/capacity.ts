// Source: server-scripts/UIBank.cs:SlotsPerTab,GetPriceNewTab; PlayerBank.cs:size — ten tabs of 30 slots, with prices based on the number already open.
export const bankTabSize = 30;
const costs = [0, 200, 1000, 2000, 5000, 10000, 15000, 20000, 50000, 100000];
export const bankTabs = costs.map((cost, index) => ({
  tab: index + 1,
  cost,
  totalSlots: (index + 1) * bankTabSize,
  totalCost: costs.slice(0, index + 1).reduce((a, b) => a + b, 0),
}));

// Source: server-scripts/PlayerInventory.cs:size,GetTotalBackpackCapacityUnlocked,IsHeaderIndex,IsUniqueBackpackAlreadyEquipped — slots 124–132 hold bags, unique names cannot repeat and extra capacity is clamped to 121.
export const baseSlots = 24;
export const bagSlots = 9;
type Bag = {
  name: string;
  backpack_slots: number;
  backpack_is_unique: boolean;
};
export function maximumBagSpace(bags: readonly Bag[]) {
  const seen = new Set<string>();
  let count = 0,
    total = 0;
  for (const bag of [...bags].sort(
    (a, b) => b.backpack_slots - a.backpack_slots,
  )) {
    if (bag.backpack_is_unique && seen.has(bag.name)) continue;
    seen.add(bag.name);
    const copies = bag.backpack_is_unique ? 1 : bagSlots - count;
    total += copies * bag.backpack_slots;
    count += copies;
    if (count === bagSlots) break;
  }
  return Math.min(121, total);
}
