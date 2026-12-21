import { test, expect } from "vitest";
import { checkPublicFiles } from "./public-files.mjs";
test("release assets exclude desktop metadata at every depth", () => {
  for (const file of [
    ".DS_Store",
    "images/npcs/.DS_Store",
    "game-bugs/._proof.webp",
    "tiles/Thumbs.db",
  ]) {
    expect(() => checkPublicFiles([file])).toThrow(/desktop metadata/);
  }
  expect(() => checkPublicFiles(["data/game.sqlite3"])).toThrow(
    /Database files/,
  );
  checkPublicFiles([
    ".well-known/security.txt",
    "_app/immutable/assets/compendium.db.hash.gz",
    "game-bugs/proof.webp",
  ]);
});
