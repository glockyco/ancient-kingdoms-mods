import { describe, expect, test } from "vitest";
import { load } from "./+page.server";
import type { PageData } from "./$types";

// The load function reads no request state.
const data = (load as unknown as () => PageData)();

const list = (id: string) => {
  const found = data.lists.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing market list ${id}`);
  return found;
};

describe("Milldenn Market page data", () => {
  test("loads eight stalls, the first five always staffed", () => {
    expect(data.stalls).toHaveLength(8);
    expect(data.stalls.map((stall) => stall.alwaysStaffed)).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(data.stallCount).toEqual({ min: 5, max: 8 });
    expect(data.priceMultiplier).toEqual({ min: 2, max: 5 });
  });

  test("prices a lot from the item's normal price and lot size", () => {
    const ferrymansKnot = list("market_finds").goods.find(
      (good) => good.id === "ferrymans_knot",
    );
    expect(ferrymansKnot?.quantity).toEqual({ min: 1, max: 1 });
    expect(ferrymansKnot?.price).toEqual({ min: 7200, max: 18000 });
    const ironOre = list("ores").goods.find((good) => good.id === "iron_ore");
    expect(ironOre?.quantity).toEqual({ min: 3, max: 9 });
    expect(ironOre?.price).toEqual({ min: 360, max: 2700 });
  });

  test("a rare list is quicker to come up as a whole than one of its items", () => {
    const marketOnly = list("market_finds");
    expect(marketOnly.goods).toHaveLength(20);
    expect(marketOnly.itemWaitHours).toBeCloseTo(
      marketOnly.averageWaitHours! * marketOnly.goods.length,
      6,
    );
    expect(marketOnly.itemWaitHours).toBeGreaterThan(100);
    expect(list("dungeon_finds").goods.length).toBeGreaterThan(0);
  });

  test("lots per restock add up to the mean restock size", () => {
    const total = data.lists.reduce((sum, entry) => sum + entry.stockChance, 0);
    expect(total).toBeGreaterThan(3);
    expect(total).toBeLessThanOrEqual(4);
  });

  test("a dungeon find costs twenty times the item's price", () => {
    for (const good of list("dungeon_finds").goods)
      expect(good.price).toEqual({
        min: good.buyPrice * 20,
        max: good.buyPrice * 20,
      });
  });
});
