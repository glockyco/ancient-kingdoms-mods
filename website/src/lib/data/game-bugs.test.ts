import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { gameBugs, type GameBugId } from "./game-bugs";

// @ts-expect-error Removing an entry must invalidate references to it.
const retired: GameBugId = "archer-shot";
test("each public defect has a stable anchor and every evidence image has exactly one caption", () => {
  expect(Object.keys(gameBugs)).not.toContain(retired);
  const files: string[] = [];
  for (const [id, entry] of Object.entries(gameBugs)) {
    expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(entry.steps.length).toBeGreaterThan(0);
    expect(entry.review.build).toBeGreaterThanOrEqual(entry.observed.build);
    for (const [name, caption] of entry.images) {
      expect(caption.trim()).not.toBe("");
      files.push(name + ".webp");
    }
  }
  expect(files.sort()).toEqual(readdirSync("static/game-bugs").sort());
});
