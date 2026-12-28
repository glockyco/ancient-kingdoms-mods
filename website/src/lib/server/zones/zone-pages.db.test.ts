import { describe, expect, it } from "vitest";
import { dropChance } from "#lib/components/drop-relations.ts";
import { getDb } from "#lib/db.server.ts";
import type { MonsterDetailData } from "#lib/types/monsters.ts";
import { zoneLoot } from "#lib/zones/views.server.ts";
import { load as loadMonster } from "../../../routes/monsters/[id]/+page.server.ts";
import { loadZoneGates } from "./zone-gates.server.ts";

const names = (gates: { key_name: string | null; from_name: string }[]) =>
  gates.map((gate) => gate.key_name ?? gate.from_name);

describe("zone gates", () => {
  it("leaves out gates that never open", () => {
    // Crypt of Decay's only gate to The Twisted Haunt is closed.
    const { exits } = loadZoneGates(getDb(), "crypt_of_decay");
    expect(exits.map((exit) => exit.id)).toEqual(["the_molten_summit"]);
    const { entrances } = loadZoneGates(getDb(), "the_twisted_haunt");
    expect(names(entrances)).toEqual(["Ornate Key"]);
  });

  it("states every condition of an entrance", () => {
    const [entrance] = loadZoneGates(getDb(), "old_valorath").entrances;
    expect(entrance).toMatchObject({
      from_id: "northern_wastes",
      key_name: "Key to Old Valorath",
      level: 50,
      item_level: 5000,
    });
  });

  it("asks for a key only if no open way leads there", () => {
    const { exits } = loadZoneGates(getDb(), "the_lone-lands");
    const keys = Object.fromEntries(exits.map((exit) => [exit.id, exit.keys]));
    expect(keys.trolls_cave).toEqual([]);
    expect(keys.urord_nog_fortress).toEqual(["Urord Gatekey"]);
  });
});

describe("zone loot", () => {
  it.each(["old_valorath", "sunken_temple", "twilight_forest"])(
    "shows the chances of the monster pages in %s",
    async (zone) => {
      const loot = await zoneLoot(zone);
      expect(loot.length).toBeGreaterThan(0);
      for (const boss of loot) {
        const { drops } = (await loadMonster({
          params: { id: boss.id },
        } as never)) as MonsterDetailData;
        const best = new Map<string, number>();
        for (const drop of drops)
          if (drop.is_bestiary && !drop.redacted)
            best.set(
              drop.item_id,
              Math.max(best.get(drop.item_id) ?? 0, dropChance(drop) ?? 0),
            );
        expect(
          Object.fromEntries(boss.drops.map((drop) => [drop.id, drop.chance])),
          boss.name,
        ).toEqual(Object.fromEntries(best));
      }
    },
    60_000,
  );
});
