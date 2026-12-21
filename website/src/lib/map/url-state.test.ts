import { buildEntityUrl } from "./entity-link";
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

test("shared map links retain zone selection and escape legacy entity identifiers", () => {
  const params = (path: string) =>
    new URL(path, "https://example.test/").searchParams;
  expect(
    parseMapQuery(params(buildEntityUrl("the_lone-lands", "zone")))
      ?.selectedZone,
  ).toBe("the_lone-lands");
  for (const type of [
    "resource",
    "gathering",
    "crafting",
    "monster",
    "quest",
  ] as const) {
    const link = buildEntityUrl("a+b & c", type);
    expect(parseMapQuery(params(link))).toMatchObject({
      entity: "a+b & c",
      etype: type,
    });
  }
});
