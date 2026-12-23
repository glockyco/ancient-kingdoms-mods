import { expect, test } from "vitest";
import { bankTabs, maximumBagSpace } from "./capacity";
const unique = { name: "Pack", backpack_slots: 14, backpack_is_unique: true };
const regular = { name: "Bag", backpack_slots: 6, backpack_is_unique: false };
test("bags compete for nine slots, with unique names counted only once", () => {
  expect(maximumBagSpace([])).toBe(0);
  expect(maximumBagSpace([regular, unique, { ...unique }])).toBe(14 + 8 * 6);
  expect(maximumBagSpace([regular])).toBe(54);
  expect(maximumBagSpace([{ ...regular, backpack_slots: 14 }])).toBe(121);
});
test("bank upgrades exclude tabs already paid for", () => {
  expect(bankTabs[0]).toMatchObject({ totalSlots: 30, totalCost: 0 });
  expect(bankTabs[3].totalCost - bankTabs[1].totalCost).toBe(3000);
  expect(bankTabs.at(-1)).toMatchObject({ totalSlots: 300, totalCost: 203200 });
});
