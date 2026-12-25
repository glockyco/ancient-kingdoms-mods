import { expect, test } from "vitest";
import { MERCENARIES, PARTIES } from "./choosing-mercenaries";

test("every party has four different mercenaries that the guide describes", () => {
  const described = new Set(MERCENARIES.map((entry) => entry.merc));
  for (const party of PARTIES) {
    expect(new Set(party.mercs).size, party.id).toBe(4);
    for (const merc of party.mercs) expect(described).toContain(merc);
  }
});
