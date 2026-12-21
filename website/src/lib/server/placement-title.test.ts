import { test } from "vitest";
import assert from "node:assert/strict";
import { placementTitle } from "./placement-title.ts";

test("chests prefer paired coordinates, then a stable reference independent of order", () => {
  const first = { id: "one", zone: "Everfrost", x: 0, y: 42.12 };
  const other = { ...first, x: 1, id: "two" };
  assert.equal(
    placementTitle("Chest", [first, other], "one", true),
    "Chest in Everfrost (0, 42.12) - Ancient Kingdoms",
  );
  const rows = [first, { ...first, id: "same" }];
  const title = placementTitle("Chest", rows, "one", true);
  assert.notEqual(title, placementTitle("Chest", rows, "same", true));
  assert.equal(title, placementTitle("Chest", rows.reverse(), "one", true));
  const hidden = placementTitle(
    "Chest",
    [{ ...first, x: null, id: "chest_123_456" }, other],
    "chest_123_456",
    true,
  );
  assert.match(
    hidden,
    /^Chest in Everfrost \(ref [A-F0-9]{8}\) - Ancient Kingdoms$/,
  );
});
