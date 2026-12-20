import { expect, test } from "vitest";
import { resourceProfessions } from "./resource-links";

const none = {
  is_plant: false,
  is_mineral: false,
  is_radiant_spark: false,
  is_fishing_spot: false,
};

test("a resource has every applicable profession and no default profession", () => {
  expect(resourceProfessions(none)).toEqual([]);
  expect(
    resourceProfessions({ ...none, is_plant: true, is_radiant_spark: true }),
  ).toEqual([
    { id: "herbalism", name: "Herbalism" },
    { id: "radiant_seeker", name: "Radiant Seeker" },
  ]);
  expect(resourceProfessions({ ...none, is_mineral: true })).toEqual([
    { id: "mining", name: "Mining" },
  ]);
  expect(resourceProfessions({ ...none, is_fishing_spot: true })).toEqual([
    { id: "fishing", name: "Fishing" },
  ]);
});
