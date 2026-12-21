import { expect, test } from "vitest";
import { missingEntity } from "./missing";
test("offer only a bounded readable slug from a recognized detail route", () => {
  expect(missingEntity("/items/iron%20ore_old-name")).toEqual({
    category: { href: "/items", label: "Items" },
    suggestion: "iron ore old name",
  });
  for (const slug of [
    "x%2Fy",
    "bad%",
    "%3Ftoken%3Dabc",
    "%3Cscript%3E",
    "123",
    "x".repeat(81),
  ])
    expect(missingEntity("/items/" + slug)?.suggestion).toBe("");
  for (const path of [
    "/map/iron_ore",
    "/missing/name",
    "/items/page/405",
    "/items/",
  ])
    expect(missingEntity(path)).toBeNull();
});
