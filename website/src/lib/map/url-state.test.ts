import { expect, test } from "vitest";
import { parseMapQuery } from "./url-state";

test("retired zone focus cannot change a shared camera or hide a selection", () => {
  const parse = (query: string) => parseMapQuery(new URLSearchParams(query));
  expect(parse("zone=winterforge")).toBeNull();
  for (const query of [
    "szone=the_lone-lands",
    "x=10&y=200&z=2&entity=teleri_elder&etype=monster&layers=elites,portals",
    "mlvl=5-30&gtier=2-4",
  ]) {
    const state = parse(query);
    expect(state).not.toBeNull();
    expect(parse(query + "&zone=winterforge")).toEqual(state);
  }
  expect(parse("zone=old&szone=the_lone-lands")?.selectedZone).toBe(
    "the_lone-lands",
  );
  expect(parse("mlvl=5-30&gtier=2-4")?.levelFilter).toEqual({
    monsterMin: 5,
    monsterMax: 30,
    gatheringMin: 2,
    gatheringMax: 4,
  });
});
