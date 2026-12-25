import { expect, test } from "vitest";
import { ENDGAME_PARTY, FIRST_FOUR, MERCENARIES } from "./choosing-mercenaries";

test("the guide describes every mercenary it recommends", () => {
  const described = MERCENARIES.map((entry) => entry.merc);
  for (const merc of [
    ...ENDGAME_PARTY,
    ...FIRST_FOUR.flatMap((slot) => slot.mercs),
  ])
    expect(described).toContain(merc);
});
